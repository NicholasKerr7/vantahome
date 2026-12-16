import React, { forwardRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Pressable from "./Pressable";
import SheetSection from "./SheetSection";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { BlurView } from "expo-blur";
import Ionicons from "@expo/vector-icons/Ionicons";
import { selectionHaptic } from "../services/haptics";
import { theme } from "../theme/theme";
import { type Device } from "../store/useHomeStore";
import DeviceCapabilityControls from "./DeviceCapabilityControls";
import { useResponsive } from "../theme/layout";
import DeviceIcon from "./DeviceIcon";
import { isGasDevice } from "../features/gas/gasDemoDevices";

/**
 * Long-press device sheet:
 * - Presents “quick controls” (sliders / buttons) without leaving the Room screen
 * - Adds daily routines through the shared routine model
 * - Links into Routines / Device detail screen
 *
 * Styling:
 * - Bottom sheet background is transparent
 * - Content is a blurred “glass” container with a purple tint overlay
 */

type Props = {
  device?: Device;
  onClose: () => void;
  onDismiss?: () => void;
  onOpenDetails: () => void;
  onGoToAutomations: () => void;
  onToggle: () => void;
  quickActionLabel?: string;
  quickActionActive?: boolean;
  onQuickSchedule: (time: { hour: number; minute: number }) => void;
  canCreateRoutines?: boolean;
  onDelete?: () => void;
};

const DeviceBottomSheet = forwardRef<BottomSheetModal, Props>(
  function DeviceBottomSheet(
    {
      device,
      onClose,
      onDismiss,
      onOpenDetails,
      onGoToAutomations,
      onToggle,
      quickActionLabel,
      quickActionActive,
      onQuickSchedule,
      canCreateRoutines = false,
      onDelete,
    },
    ref,
  ) {
    const { contentWidth, gutter, isTablet, isLandscape, scale } =
      useResponsive(760);
    // Two-stage sheet: compact quick view, then expanded controls.
    const snapPoints = useMemo(
      () =>
        isTablet
          ? isLandscape
            ? ["56%", "88%"]
            : ["52%", "86%"]
          : ["56%", "88%"],
      [isTablet, isLandscape],
    );
    const glassRadius = Math.round((isTablet ? 30 : 26) * scale);
    const iconWrapSize = Math.round((isTablet ? 52 : 44) * scale);
    const iconWrapRadius = Math.round(iconWrapSize * 0.36);
    const iconSize = Math.round((isTablet ? 22 : 20) * scale);
    const powerSize = Math.max(44, Math.round(44 * scale));
    const powerRadius = Math.round(powerSize * 0.4);
    const powerIconSize = Math.round((isTablet ? 20 : 18) * scale);
    const titleSize = Math.round((isTablet ? 18 : 16) * scale);
    const subSize = Math.round((isTablet ? 13 : 12) * scale);
    const sectionPad = Math.round((isTablet ? 16 : 14) * scale);
    const sectionTitleSize = Math.round((isTablet ? 14 : 13) * scale);
    const chipHeight = Math.max(44, Math.round(44 * scale));
    const chipRadius = theme.radius.sm;
    const chipText = Math.round((isTablet ? 13 : 12) * scale);
    const linkHeight = Math.round((isTablet ? 48 : 44) * scale);
    const footerHeight = Math.round((isTablet ? 50 : 46) * scale);
    const sheetWrapStyle: StyleProp<ViewStyle> = [
      styles.sheetWrap,
      { padding: gutter },
    ];
    const glassStyle: StyleProp<ViewStyle> = [
      styles.glass,
      {
        width: "100%",
        maxWidth: contentWidth,
        alignSelf: "center",
        borderRadius: glassRadius,
      },
    ];
    const iconWrapStyle = (on: boolean): StyleProp<ViewStyle> => [
      styles.iconWrap,
      {
        width: iconWrapSize,
        height: iconWrapSize,
        borderRadius: iconWrapRadius,
      },
      on && styles.iconWrapOn,
    ];
    const powerStyle = (on: boolean): StyleProp<ViewStyle> => [
      styles.power,
      {
        width: powerSize,
        height: powerSize,
        borderRadius: powerRadius,
      },
      on && styles.powerOn,
    ];
    const titleTextStyle: StyleProp<TextStyle> = [
      styles.title,
      { fontSize: titleSize },
    ];
    const subTextStyle: StyleProp<TextStyle> = [
      styles.sub,
      { fontSize: subSize },
    ];
    const sectionStyle: StyleProp<ViewStyle> = [
      styles.section,
      {
        padding: sectionPad,
        borderRadius: Math.round(sectionPad * 1.4),
      },
    ];
    const quickControlsWrapStyle: StyleProp<ViewStyle> = [
      styles.quickControlsWrap,
      !isTablet && styles.quickControlsWrapMobile,
      !isTablet && {
        padding: Math.round(10 * scale),
        borderRadius: Math.round(16 * scale),
      },
    ];
    const sectionTitleStyle: StyleProp<TextStyle> = [
      styles.sectionTitle,
      { fontSize: sectionTitleSize },
    ];
    const scheduleRowStyle: StyleProp<ViewStyle> = {
      flexDirection: "row",
      gap: 10,
      marginTop: 10,
    };
    const chipStyle: StyleProp<ViewStyle> = [
      styles.chip,
      { height: chipHeight, borderRadius: chipRadius },
    ];
    const chipTextStyle: StyleProp<TextStyle> = [
      styles.chipText,
      { fontSize: chipText },
    ];
    const linkButtonStyle: StyleProp<ViewStyle> = [
      styles.linkBtn,
      {
        marginTop: 12,
        height: linkHeight,
        borderRadius: Math.round(linkHeight * 0.4),
      },
    ];
    const linkButtonTextStyle: StyleProp<TextStyle> = [
      styles.linkBtnText,
      { fontSize: chipText },
    ];
    const footerRowStyle: StyleProp<ViewStyle> = {
      flexDirection: "row",
      gap: 10,
      marginTop: 6,
    };
    const footerButtonStyle: StyleProp<ViewStyle> = [
      styles.footerBtn,
      {
        height: footerHeight,
        borderRadius: Math.round(footerHeight * 0.38),
      },
    ];
    const footerButtonTextStyle: StyleProp<TextStyle> = [
      styles.footerBtnText,
      { fontSize: chipText },
    ];
    const deleteButtonStyle: StyleProp<ViewStyle> = [
      styles.footerBtn,
      {
        height: footerHeight,
        borderRadius: Math.round(footerHeight * 0.38),
      },
      styles.deleteBtn,
    ];
    const deleteButtonTextStyle: StyleProp<TextStyle> = [
      styles.footerBtnText,
      { color: "#ffebef", fontSize: chipText },
    ];
    const flex1Style: StyleProp<ViewStyle> = { flex: 1 };
    const transparentBackgroundStyle: ViewStyle = {
      backgroundColor: "transparent",
    };

    // Arming, cover, and reading shortcuts need their own state rather than the device's power state.
    const hasQuickActionOverride = quickActionLabel !== undefined;
    const actionActive = hasQuickActionOverride
      ? (quickActionActive ?? false)
      : Boolean(device?.isOn);

    return (
      <BottomSheetModal
        ref={ref}
        onDismiss={onDismiss}
        index={0}
        snapPoints={snapPoints}
        backdropComponent={(p) => (
          <BottomSheetBackdrop
            {...p}
            appearsOnIndex={0}
            disappearsOnIndex={-1}
            opacity={0.35}
          />
        )}
        // We render our own blurred background container, so keep the sheet itself transparent.
        backgroundStyle={transparentBackgroundStyle}
        handleIndicatorStyle={styles.handle}
      >
        <BottomSheetScrollView contentContainerStyle={sheetWrapStyle} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
          <View style={glassStyle}>
            {/* Real blur glass */}
            <BlurView
              intensity={45}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
            {/* Theme tint so the blur always feels “Vanta purple” */}
            <View style={styles.glassTint} />

            <View style={styles.content}>
              {!device ? null : (
                <>
                  <View style={styles.header}>
                    <View
                      style={iconWrapStyle(device.isOn)}
                    >
                      <DeviceIcon
                        kind={device.kind}
                        size={iconSize}
                        color={theme.colors.text}
                      />
                    </View>

                    <View style={flex1Style}>
                      <Text style={styles.eyebrow}>QUICK CONTROLS</Text>
                      <Text style={titleTextStyle}>{device.name}</Text>
                      <Text style={subTextStyle}>
                        {isGasDevice(device.kind) ? device.kind === "gas-leak" && device.gasLeakDetected ? "Leak demo active" : "Local gas simulation" : device.kind === "ac"
                          ? `${device.tempC ?? 22}°C • ${(device.mode ?? "cold").toUpperCase()}`
                          : device.kind === "light"
                            ? `Brightness ${device.brightness ?? 60}%`
                            : device.kind === "water-heater"
                              ? `${device.tempC ?? 52}°C • ${(
                                  device.heaterMode ?? "eco"
                                ).toUpperCase()}`
                            : device.kind === "tv" || device.kind === "speaker"
                              ? `Volume ${device.volume ?? 20}`
                              : device.isOn
                                ? "Running"
                                : "Off"}
                      </Text>
                    </View>

                    <Pressable
                      accessibilityLabel={hasQuickActionOverride ? `${quickActionLabel}: ${device.name}` : isGasDevice(device.kind) ? `Open controls for ${device.name}` : `${device.isOn ? "Turn off" : "Turn on"} ${device.name}`}
                      accessibilityState={{ selected: actionActive }}
                      onPress={!hasQuickActionOverride && isGasDevice(device.kind) ? onOpenDetails : onToggle}
                      style={powerStyle(actionActive)}
                    >
                      <Ionicons
                        name={hasQuickActionOverride ? "flash-outline" : isGasDevice(device.kind) ? "options-outline" : "power"}
                        size={powerIconSize}
                        color={theme.colors.text}
                      />
                    </Pressable>
                  </View>

                  <SheetSection
                    title="Quick controls"
                    sectionStyle={sectionStyle}
                    titleStyle={sectionTitleStyle}
                  >
                    <View style={quickControlsWrapStyle}>
                      <DeviceCapabilityControls
                        device={device}
                        context="quick"
                        variant="dark"
                        layout={isTablet ? "grid" : "compact"}
                        enableHaptics
                      />
                    </View>
                  </SheetSection>

                  {!isGasDevice(device.kind) && <SheetSection
                    title="Quick routines"
                    sectionStyle={sectionStyle}
                    titleStyle={sectionTitleStyle}
                  >
                    <View style={scheduleRowStyle}>
                      <Pressable
                        accessibilityLabel="Create daily routine at 9:00 PM"
                        accessibilityState={{ disabled: !canCreateRoutines }}
                        disabled={!canCreateRoutines}
                        style={[chipStyle, !canCreateRoutines && styles.routineDisabled]}
                        onPress={() => {
                          void selectionHaptic();
                          onQuickSchedule({ hour: 21, minute: 0 });
                        }}
                      >
                        <Text style={chipTextStyle}>
                          Daily at 9:00 PM
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityLabel="Create daily routine at 7:00 AM"
                        accessibilityState={{ disabled: !canCreateRoutines }}
                        disabled={!canCreateRoutines}
                        style={[chipStyle, !canCreateRoutines && styles.routineDisabled]}
                        onPress={() => {
                          void selectionHaptic();
                          onQuickSchedule({ hour: 7, minute: 0 });
                        }}
                      >
                        <Text style={chipTextStyle}>
                          Daily at 7:00 AM
                        </Text>
                      </Pressable>
                    </View>

                    {canCreateRoutines && <Pressable
                      style={linkButtonStyle}
                      onPress={onGoToAutomations}
                    >
                      <Ionicons
                        name="flash"
                        size={Math.round((isTablet ? 18 : 16) * scale)}
                        color={theme.colors.text}
                      />
                      <Text style={linkButtonTextStyle}>
                        Manage device routines
                      </Text>
                    </Pressable>}
                  </SheetSection>}

                  <View style={footerRowStyle}>
                    <Pressable
                      style={[footerButtonStyle, styles.primaryButton]}
                      onPress={onOpenDetails}
                    >
                      <Text style={[footerButtonTextStyle, styles.primaryButtonText]}>Full controls</Text>
                    </Pressable>
                    <Pressable
                      style={footerButtonStyle}
                      onPress={onClose}
                    >
                      <Text style={footerButtonTextStyle}>Close</Text>
                    </Pressable>
                  </View>
                  {onDelete ? (
                    <Pressable
                      style={deleteButtonStyle}
                      onPress={() => {
                        onDelete();
                        onClose();
                      }}
                    >
                      <Text style={deleteButtonTextStyle}>Delete device</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

export default DeviceBottomSheet;

const styles = StyleSheet.create({
  routineDisabled: { opacity: 0.4 },
  handle: { backgroundColor: theme.colors.card2, width: 46 },
  sheetWrap: { alignItems: "center" },
  glass: {
    borderRadius: 26,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    backgroundColor: theme.colors.card2,
  },
  glassTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.glass,
  },
  content: { padding: 18, paddingBottom: 18 },

  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapOn: { backgroundColor: theme.colors.bg1, borderColor: theme.colors.accent },

  power: {
    width: 40,
    height: 40,
    borderRadius: 16,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  powerOn: { backgroundColor: theme.colors.bg1, borderColor: theme.colors.accent },

  eyebrow: { color: theme.colors.accentText, fontSize: 9, letterSpacing: 1.5, fontWeight: "600", marginBottom: 5 },
  title: { color: theme.colors.text, fontWeight: "500", fontSize: 18 },
  primaryButton: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  primaryButtonText: { color: theme.colors.bg0 },
  sub: {
    color: theme.colors.subtext,
    fontWeight: "400",
    marginTop: 6,
    fontSize: 12,
  },

  section: {
    marginTop: 18,
    padding: 14,
    borderRadius: 22,
    backgroundColor: theme.colors.card2,
  },
  sectionTitle: { color: theme.colors.text, fontWeight: "600" },

  chip: {
    flex: 1,
    height: 40,
    borderRadius: 18,
    backgroundColor: theme.colors.bg1,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { color: theme.colors.text, fontWeight: "600", fontSize: 12 },

  linkBtn: {
    height: 44,
    borderRadius: 18,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  linkBtnText: { color: theme.colors.text, fontWeight: "600" },

  footerBtn: {
    flex: 1,
    height: 46,
    borderRadius: 18,
    backgroundColor: theme.colors.card2,
    borderWidth: 1,
    borderColor: theme.colors.stroke,
    alignItems: "center",
    justifyContent: "center",
  },
  footerBtnText: { color: theme.colors.text, fontWeight: "600" },
  quickControlsWrap: { marginTop: 8 },
  quickControlsWrapMobile: { backgroundColor: "transparent" },
  deleteBtn: {
    marginTop: 10,
    backgroundColor: "rgba(255, 99, 132, 0.18)",
    borderColor: theme.colors.stroke,
  },
});
