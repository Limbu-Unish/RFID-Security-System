import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NotificationProvider } from "./contexts/NotificationContext";
import AccessLogScreen from "./screens/AccessLogScreen";
import AttendanceScreen from "./screens/AttendenceScreen";
import DeniedScreen from "./screens/DeniedScreen";
import LiveMonitorScreen from "./screens/LiveMoniorScreen";
const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <NotificationProvider>
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: "coral",
          headerShown: false,
        }}
      >
        <Tab.Screen
          name="Attendance"
          component={AttendanceScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="people-outline" size={size} color={color} />
            ),
          }}
        />

        <Tab.Screen
          name="Denied Access"
          component={DeniedScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="close-circle-outline" size={size} color={color} />
            ),
          }}
        />

        <Tab.Screen
          name="Live Monitor"
          component={LiveMonitorScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="videocam-outline" size={size} color={color} />
            ),
          }}
        />

        <Tab.Screen
          name="Access Log"
          component={AccessLogScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="list-outline" size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    </NotificationProvider>
  );
}
