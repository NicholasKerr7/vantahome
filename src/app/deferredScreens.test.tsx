import React, { type ComponentProps, type PropsWithChildren } from "react";
import { render, within } from "@testing-library/react-native";

/** Observe evaluation separately from mounting so merely registering a route must be cheap. */
const mockLoad = jest.fn();
jest.mock("@gorhom/bottom-sheet", () => {
  mockLoad("sheets");
  const { View } = require("react-native");
  return {
    BottomSheetModalProvider: ({ children }: PropsWithChildren) => <View testID="portal">{children}</View>,
  };
});
jest.mock("../screens/RoomScreen", () => {
  mockLoad("room");
  const { Text } = require("react-native");
  return { default: ({ route }: { route: { params: { roomId: string } } }) => <Text>{route.params.roomId}</Text> };
});
jest.mock("../screens/DeviceDetailRoute", () => {
  mockLoad("device");
  return { default: () => null };
});

test("registration evaluates no private screen and the room alone gets its sheet portal", () => {
  require("./AppNavigator");
  const { RoomScreen } = require("./deferredScreens") as typeof import("./deferredScreens");
  expect(mockLoad).not.toHaveBeenCalled();
  const navigation = {} as ComponentProps<typeof RoomScreen>["navigation"];
  const route = { key: "room", name: "Room" as const, params: { roomId: "Living room" } };
  const screen = render(<RoomScreen navigation={navigation} route={route} />);
  expect(within(screen.getByTestId("portal")).getByText("Living room")).toBeTruthy();
  const next = { ...route, params: { roomId: "Kitchen" } };
  screen.rerender(<RoomScreen navigation={navigation} route={next} />);
  expect(within(screen.getByTestId("portal")).getByText("Kitchen")).toBeTruthy();
  expect(mockLoad.mock.calls.flat()).toEqual(["sheets", "room"]);
});
