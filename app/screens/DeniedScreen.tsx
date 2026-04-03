import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import React, { useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotifications } from "../contexts/NotificationContext"; // 🔹 import context

/* ------------------------------------------------------------------ */
/* 1. Axios + BASE_URL + mediaUrl helper                               */
/* ------------------------------------------------------------------ */
const { width } = Dimensions.get("window");
const BASE_URL = "http://10.37.253.239:8000";
const api = axios.create({ baseURL: `${BASE_URL}/api` });

const mediaUrl = (path?: string) =>
  !path ? "" : path.startsWith("http") ? path : `${BASE_URL}${path}`;

/* ------------------------------------------------------------------ */
/* 2. Typed hook for /api/intrusions/ + POLLING                       */
/* ------------------------------------------------------------------ */
interface Intrusion {
  id: number;
  card_uid: string;
  image: string;
  attempt_time: string;
}

const POLL_INTERVAL = 5_000; // ms

function useIntrusions() {
  const [data, setData] = useState<Intrusion[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchIntrusions = async () => {
    try {
      const { data: list } = await api.get<Intrusion[]>("/intrusions/");
      setData(list);
    } catch (e) {
      console.error("fetch intrusions", e);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const startPolling = () => {
    fetchIntrusions();
    if (intervalRef.current) return;
    intervalRef.current = setInterval(fetchIntrusions, POLL_INTERVAL);
  };

  const stopPolling = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  React.useEffect(() => {
    startPolling();
    return stopPolling;
  }, []);

  return {
    intrusions: data,
    loading,
    refetch: fetchIntrusions,
    startPolling,
    stopPolling,
  };
}

/* ------------------------------------------------------------------ */
/* 3. DeniedScreen Component                                           */
/* ------------------------------------------------------------------ */
export default function DeniedScreen() {
  const { intrusions, loading } = useIntrusions();
  const [showSidebar, setShowSidebar] = useState(false);
  const slideAnim = useRef(new Animated.Value(width)).current;

  //  use global notification context
  const { notifications, hasUnread, markAsRead } = useNotifications();

  /* ---------- sidebar animation ---------- */
  const openSidebar = () => {
    setShowSidebar(true);
    markAsRead(); // 🔹 clear red dot globally
    Animated.timing(slideAnim, {
      toValue: width * 0.15,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const closeSidebar = () => {
    Animated.timing(slideAnim, {
      toValue: width,
      duration: 300,
      useNativeDriver: false,
    }).start(() => setShowSidebar(false));
  };

  /* ---------- render ---------- */
  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#0f172a" barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Code Human</Text>
          <Text style={styles.headerSubtitle}>Denied Access Logs</Text>
        </View>
        <TouchableOpacity onPress={openSidebar} style={styles.iconWrapper}>
          <Ionicons name="notifications-outline" size={26} color="#ffffff" />
          {hasUnread && <View style={styles.notificationDot} />}
          {/*  global red dot */}
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Loading…</Text>
        </View>
      ) : intrusions.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No denied access records</Text>
        </View>
      ) : (
        <FlatList
          data={intrusions}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.card}>
              {item.image ? (
                <Image
                  source={{ uri: mediaUrl(item.image) }}
                  style={styles.image}
                />
              ) : (
                <View style={styles.noImageBox}>
                  <Text style={styles.noImageText}>No image found</Text>
                </View>
              )}
              <View style={styles.info}>
                <Text style={styles.rfid}>Card UID: {item.card_uid}</Text>
                <Text style={styles.time}>
                  Date and Time: {new Date(item.attempt_time).toLocaleString()}
                </Text>
              </View>
            </View>
          )}
        />
      )}

      {/* Sidebar overlay */}
      {showSidebar && (
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={closeSidebar}
        />
      )}

      {/* Sidebar */}
      {showSidebar && (
        <Animated.View style={[styles.sidebar, { left: slideAnim }]}>
          <View style={styles.sidebarHeader}>
            <Text style={styles.sidebarTitle}>Notifications</Text>
            <TouchableOpacity onPress={closeSidebar}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>
          </View>

          {notifications.length === 0 ? (
            <View style={{ padding: 20 }}>
              <Text style={{ color: "#6b7280" }}>No notifications yet</Text>
            </View>
          ) : (
            notifications.map((note, idx) => (
              <View key={idx} style={styles.notificationCard}>
                <Text style={styles.notificationText}>
                  {note.type === "intrusion_image"
                    ? `Intrusion detected: ${note.card_uid}`
                    : note.type === "access_denied"
                      ? `Access denied: ${note.card_uid}`
                      : note.type === "door_locked"
                        ? `Door locked!`
                        : note.type === "attendance"
                          ? `Attendance marked: ${note.card_uid}`
                          : JSON.stringify(note)}
                </Text>
              </View>
            ))
          )}
        </Animated.View>
      )}
    </View>
  );
}

// Styles

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    backgroundColor: "#0f172a",
    paddingVertical: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { color: "#fff", fontSize: 24, fontWeight: "bold" },
  headerSubtitle: { color: "#cbd5f5", marginTop: 5 },
  iconWrapper: { padding: 6 },
  notificationDot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ef4444",
  },
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 16, color: "#6b7280" },
  card: {
    backgroundColor: "#fff",
    margin: 12,
    borderRadius: 16,
    elevation: 3,
    overflow: "hidden",
  },
  noImageBox: {
    width: "100%",
    height: 200,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#d1d5db",
  },
  noImageText: { color: "#1f2937", fontSize: 16, fontWeight: "500" },
  image: { width: "100%", height: 200 },
  info: { padding: 12 },
  rfid: { fontWeight: "600", marginBottom: 4 },
  time: { color: "#555" },
  overlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sidebar: {
    position: "absolute",
    top: 0,
    width: width * 0.85,
    height: "100%",
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 30,
    borderBottomLeftRadius: 30,
    paddingTop: 50,
    elevation: 12,
  },
  sidebarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  sidebarTitle: { fontSize: 18, fontWeight: "bold", color: "#0f172a" },
  close: { fontSize: 20, color: "#ef4444" },
  notificationCard: {
    backgroundColor: "#f8fafc",
    marginHorizontal: 14,
    marginVertical: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  notificationText: { fontSize: 13, color: "#334155" },
});
