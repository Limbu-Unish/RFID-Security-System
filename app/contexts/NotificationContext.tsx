import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Animated, Text } from "react-native";

export interface Notification {
  type: "attendance" | "access_denied" | "door_locked" | "intrusion_image";
  card_uid?: string;
  timestamp?: string;
  [key: string]: any;
}

interface NotificationContextType {
  notifications: Notification[];
  hasUnread: boolean;
  markAsRead: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  hasUnread: false,
  markAsRead: () => {},
});

export const useNotifications = () => useContext(NotificationContext);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hasUnread, setHasUnread] = useState(false);

  // Toast animation
  const toastAnim = useRef(new Animated.Value(0)).current;
  const [toastNotification, setToastNotification] =
    useState<Notification | null>(null);
  const toastLock = useRef(false);

  // -------------------- Show toast --------------------
  const showToast = (data: Notification) => {
    if (toastLock.current) return; // prevent multiple toasts

    toastLock.current = true;
    setToastNotification(data);

    Animated.timing(toastAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setToastNotification(null);
        toastLock.current = false;
      });
    }, 3000);
  };

  // -------------------- WebSocket --------------------
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (wsRef.current) return; // ensure only one WS

    wsRef.current = new WebSocket("ws://10.37.253.239:8000/ws/live/");

    wsRef.current.onopen = () => console.log("WebSocket connected");

    wsRef.current.onmessage = (e) => {
      try {
        const data: Notification = JSON.parse(e.data);

        if (
          [
            "attendance",
            "access_denied",
            "door_locked",
            "intrusion_image",
          ].includes(data.type)
        ) {
          //  Add notification once
          setNotifications((prev) => [data, ...prev].slice(0, 50));
          setHasUnread(true);

          //  Show toast
          showToast(data);
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    };

    wsRef.current.onerror = (err) => console.error("WebSocket error:", err);
    wsRef.current.onclose = () => console.log("WebSocket closed");

    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, []);

  const markAsRead = () => setHasUnread(false);

  return (
    <NotificationContext.Provider
      value={{ notifications, hasUnread, markAsRead }}
    >
      {children}

      {/* -------------------- Global Toast -------------------- */}
      {toastNotification && (
        <Animated.View
          style={{
            position: "absolute",
            top: 50,
            left: 20,
            right: 20,
            backgroundColor: "#1e293b",
            padding: 12,
            borderRadius: 14,
            opacity: toastAnim,
            transform: [
              {
                translateY: toastAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-80, 0],
                }),
              },
            ],
            zIndex: 100,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "600" }}>
            {toastNotification.type === "access_denied"
              ? `Access denied: ${toastNotification.card_uid ?? "Unknown"}`
              : toastNotification.type === "attendance"
                ? `Attendance marked: ${toastNotification.card_uid ?? "Unknown"}`
                : toastNotification.type === "door_locked"
                  ? "Door locked!"
                  : toastNotification.type === "intrusion_image"
                    ? `Intrusion detected: ${toastNotification.card_uid ?? "Unknown"}`
                    : JSON.stringify(toastNotification)}
          </Text>
        </Animated.View>
      )}
    </NotificationContext.Provider>
  );
};

export default NotificationProvider;
