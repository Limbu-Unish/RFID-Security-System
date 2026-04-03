import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import React, { useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotifications } from "../contexts/NotificationContext";

const { width } = Dimensions.get("window");
const BASE_URL = "http://10.37.253.239:8000";
const api = axios.create({ baseURL: `${BASE_URL}/api` });
const POLL_INTERVAL = 5000;

// -------------------- Custom Hook --------------------
function useAccessLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await api.get("/access-logs/");
        setLogs(res.data);
      } catch (err) {
        console.error(err);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
    const interval = setInterval(fetchLogs, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  return { logs, loading };
}

// -------------------- AccessLogScreen --------------------
export default function AccessLogScreen() {
  const { logs, loading } = useAccessLogs();
  const { notifications, hasUnread, markAsRead } = useNotifications();

  const [showSidebar, setShowSidebar] = useState(false);
  const slideAnim = useRef(new Animated.Value(width)).current;

  // Open sidebar
  const openSidebar = () => {
    setShowSidebar(true);
    Animated.timing(slideAnim, {
      toValue: width * 0.15, // sidebar width
      duration: 300,
      useNativeDriver: false,
    }).start(() => {
      markAsRead(); // mark notifications as read
    });
  };

  // Close sidebar
  const closeSidebar = () => {
    Animated.timing(slideAnim, {
      toValue: width,
      duration: 300,
      useNativeDriver: false,
    }).start(() => setShowSidebar(false));
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#0f172a" barStyle="light-content" />

      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Code Human</Text>
          <Text style={styles.headerSubtitle}>Access History</Text>
        </View>
        <TouchableOpacity onPress={openSidebar} style={styles.iconWrapper}>
          <Ionicons name="notifications-outline" size={26} color="#fff" />
          {hasUnread && <View style={styles.notificationDot} />}
        </TouchableOpacity>
      </View>

      {/* ACCESS LOG LIST */}
      {loading ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Loading…</Text>
        </View>
      ) : logs.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No access records</Text>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item, idx) =>
            `${item.card_uid}-${item.access_time}-${idx}`
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.info}>
                <Text style={styles.rfid}>Card UID: {item.card_uid}</Text>
                <Text style={styles.name}>
                  User: {item.owner_name ?? "Unknown"}
                </Text>
                <Text style={styles.time}>
                  {new Date(item.access_time).toLocaleString()}
                </Text>
                <Text style={styles.status}>
                  <Text style={{ color: "#000" }}>Access: </Text>
                  <Text
                    style={{
                      color: item.access_granted ? "#22c55e" : "#ef4444",
                    }}
                  >
                    {item.access_granted ? "GRANTED" : "DENIED"}
                  </Text>
                </Text>
              </View>
            </View>
          )}
        />
      )}

      {/* SIDEBAR OVERLAY */}
      {showSidebar && (
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={closeSidebar}
        />
      )}

      {/* SIDEBAR */}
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
                  {note.type === "access_denied"
                    ? `Access denied: ${note.card_uid ?? "Unknown"}`
                    : note.type === "attendance"
                      ? `Attendance marked: ${note.card_uid ?? "Unknown"}`
                      : note.type === "door_locked"
                        ? "Door locked!"
                        : note.type === "intrusion_image"
                          ? `Intrusion detected: ${note.card_uid ?? "Unknown"}`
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

// -------------------- STYLES --------------------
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
  },

  info: { padding: 16 },
  rfid: { fontWeight: "600", marginBottom: 4 },
  name: { color: "#334155", marginBottom: 4 },
  time: { color: "#555", marginBottom: 6 },
  status: { fontWeight: "700", fontSize: 14 },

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
    padding: 12,
    borderRadius: 10,
  },
  notificationText: { fontSize: 13, color: "#334155" },
});
