import { render } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { stubReactNative } from "@/test-utils/reactNative";

jest.mock("@/components/tv/TVNavBar", () => ({ TVNavBar: () => null }));
// The unit config maps expo-router to a stub with no navigators. The layout
// renders a Stack on TV and a Redirect, which none of these tests look at, and
// redirects from the group's own route: these tests sit on the Home tab.
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouterModule"),
  Redirect: () => null,
  Stack: () => null,
  useSegments: () => ["(auth)", "(tabs)", "(home)"],
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: {} }),
}));
jest.mock("@/components/music/MiniPlayerBar", () => ({
  MiniPlayerBar: () => null,
}));
jest.mock("@/components/music/MusicPlaybackEngine", () => ({
  MusicPlaybackEngine: () => null,
}));

jest.mock("expo-router/js-tabs", () => {
  const Tabs = ({ children }: { children: ReactNode }) => children;
  Tabs.Screen = ({ name, options }: {
    name: string;
    options: Record<string, unknown>;
  }) => {
    if (options.href !== null) mockTriggers[name] = options;
    return null;
  };
  return { Tabs };
});

// The native tab bar is not in Jest: a stand-in that keeps the props each
// trigger was given.
const mockTriggers: Record<string, Record<string, unknown>> = {};
jest.mock("expo-router/native-tabs", () => {
  const Trigger = ({
    children,
    ...props
  }: {
    name: string;
    children?: ReactNode;
  }) => {
    mockTriggers[props.name] = props;
    return null;
  };
  Trigger.Label = () => null;
  Trigger.Icon = () => null;
  const NativeTabs = ({ children }: { children?: ReactNode }) => children;
  NativeTabs.Trigger = Trigger;
  return { NativeTabs };
});

const renderTabs = async () => {
  const TabsLayout = jest.requireActual("@/app/(auth)/(tabs)/_layout").default;
  await render(<TabsLayout />);
  return mockTriggers["(search)"];
};

beforeEach(() => {
  for (const name of Object.keys(mockTriggers)) delete mockTriggers[name];
  stubReactNative();
});

describe("Discover and TV Search", () => {
  test("places Discover between Home and Library on mobile", async () => {
    const discover = await renderTabs();
    expect(Object.keys(mockTriggers)).toEqual([
      "(home)",
      "(search)",
      "(libraries)",
      "(more)",
    ]);
    expect(discover.title).toBe("search.discover");
    expect(discover.tabBarAccessibilityLabel).toBe(discover.title);
  });

  test("keeps the plain TV Search tab", async () => {
    stubReactNative({ isTV: true });
    const search = await renderTabs();
    expect(search.role).toBeUndefined();
    expect(search.disableAutomaticSearchActivation).toBeUndefined();
  });
});
