import Expo
import React
import ReactAppDependencyProvider

@UIApplicationMain
public class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  fileprivate var startupOptions: [UIApplication.LaunchOptionsKey: Any]?

  /// Bind Expo at process launch. UIKit supplies the window scene in a separate callback.
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    startupOptions = launchOptions
    bindReactNativeFactory(factory)

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    let result = RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result
  }
}

/// Hosts one React root for the lifetime of the app, including scene reconnection.
@objc(VantaHomeSceneDelegate)
final class VantaHomeSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private var appDelegate: AppDelegate? { UIApplication.shared.delegate as? AppDelegate }

  /// Attach the window before starting React so the splash screen and links reach the same root.
  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene, let app = appDelegate, let factory = app.factory else { return }
    if let existing = app.window {
      existing.windowScene = scene
      window = existing
      existing.makeKeyAndVisible()
      self.scene(scene, openURLContexts: options.urlContexts)
      for activity in options.userActivities { self.scene(scene, continue: activity) }
      return
    }

    let window = UIWindow(windowScene: scene)
    self.window = window
    app.window = window
    var launch = app.startupOptions ?? [:]
    app.startupOptions = nil
    // Linking.getInitialURL reads the launch dictionary before JS listeners are registered.
    let webpage = options.userActivities.first { $0.activityType == NSUserActivityTypeBrowsingWeb }?.webpageURL
    if let url = options.urlContexts.first?.url ?? webpage { launch[.url] = url }
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: launch)
  }

  /// Release UIKit's scene association while retaining the single app-owned React root.
  func sceneDidDisconnect(_ scene: UIScene) {
    if window?.windowScene === scene { window?.windowScene = nil }
    window = nil
  }

  /// Preserve the existing Expo and React Native handlers for links arriving while running.
  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    for context in contexts {
      var options: [UIApplication.OpenURLOptionsKey: Any] = [.openInPlace: context.options.openInPlace]
      options[.sourceApplication] = context.options.sourceApplication
      options[.annotation] = context.options.annotation
      _ = appDelegate?.application(.shared, open: context.url, options: options)
    }
  }

  /// Route universal links through the same application handlers as before scene adoption.
  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = appDelegate?.application(.shared, continue: userActivity, restorationHandler: { _ in })
  }

  /// Notify Expo subscribers on activation. UIKit already sends the notifications React observes.
  func sceneDidBecomeActive(_ scene: UIScene) {
    appDelegate?.applicationDidBecomeActive(.shared)
  }

  /// Pause subscriber work when attention moves away from this window.
  func sceneWillResignActive(_ scene: UIScene) {
    appDelegate?.applicationWillResignActive(.shared)
  }

  /// Deliver background transitions to modules registered on the Expo app delegate.
  func sceneDidEnterBackground(_ scene: UIScene) {
    appDelegate?.applicationDidEnterBackground(.shared)
  }

  /// Restore Expo subscribers before the foreground window becomes active.
  func sceneWillEnterForeground(_ scene: UIScene) {
    appDelegate?.applicationWillEnterForeground(.shared)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    // needed to return the correct URL for expo-dev-client.
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
