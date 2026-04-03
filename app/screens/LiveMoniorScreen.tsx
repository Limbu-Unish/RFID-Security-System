import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import {
  Notification,
  useNotifications,
} from "../contexts/NotificationContext";

const { width, height } = Dimensions.get("window");
const ESP32_STREAM_URL = "http://10.37.253.41:81/stream";

export default function LiveMonitorScreen() {
  const [showRFID, setShowRFID] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [users, setUsers] = useState([]);
  const [username, setUsername] = useState("");
  const [cardId, setCardId] = useState("");
  const [saving, setSaving] = useState(false);

  const rfidAnim = useRef(new Animated.Value(height)).current;
  const notifAnim = useRef(new Animated.Value(width)).current;

  const { notifications, hasUnread, markAsRead } = useNotifications();
  const [toastNotification, setToastNotification] =
    useState<Notification | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;

  const toast = (msg: string) => {
    if (Platform.OS === "android") ToastAndroid.show(msg, ToastAndroid.SHORT);
    else Alert.alert(msg);
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(
        "http://10.37.253.239:8000/api/registered-cards/",
      );
      const data = await res.json();
      setUsers(
        data.map((u: any) => ({
          username: u.owner_name,
          rfid: u.card_uid,
          attendance: u.total_attendance,
        })),
      );
    } catch (e) {
      console.error("Failed to fetch users:", e);
    }
  };
  /* ---------- Fetch Users ---------- */
  useEffect(() => {
    fetchUsers();
  }, []);

  /* ---------- Add / Delete RFID ---------- */
  const handleAddRfid = async () => {
    if (!username.trim() || !cardId.trim())
      return toast("Please fill both fields");
    setSaving(true);
    try {
      const res = await fetch("http://10.37.253.239:8000/api/register-rfid/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_name: username.trim(),
          card_uid: cardId.trim(),
          is_active: true,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      setUsername("");
      setCardId("");
      fetchUsers();
      toast("RFID added successfully!");
    } catch (e) {
      console.error(e);
      alert("Save error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (cardUid: string) => {
    if (!cardUid) return;
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to remove this RFID?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes",
          onPress: async () => {
            try {
              const res = await fetch(
                "http://10.37.253.239:8000/api/remove-rfid/",
                {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ card_uid: cardUid }),
                },
              );
              if (!res.ok) throw new Error("Delete failed");
              fetchUsers();
              toast("RFID removed.");
            } catch (e) {
              console.error(e);
              Alert.alert("Delete error");
            }
          },
        },
      ],
    );
  };

  /* ---------- Animations ---------- */
  const openRFID = () => {
    setShowRFID(true);
    Animated.timing(rfidAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const closeRFID = () => {
    Animated.timing(rfidAnim, {
      toValue: height,
      duration: 300,
      useNativeDriver: false,
    }).start(() => setShowRFID(false));
  };

  const openNotifications = () => {
    setShowNotifications(true);
    markAsRead();
    Animated.timing(notifAnim, {
      toValue: width * 0.15,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const closeNotifications = () => {
    Animated.timing(notifAnim, {
      toValue: width,
      duration: 300,
      useNativeDriver: false,
    }).start(() => setShowNotifications(false));
  };

  /* ---------- WebSocket for toast only ---------- */
  useEffect(() => {
    const ws = new WebSocket("ws://10.37.253.239:8000/ws/live/");
    ws.onopen = () => console.log("WebSocket connected");
    ws.onmessage = (e) => {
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
            }).start(() => setToastNotification(null));
          }, 3000);
        }
      } catch (err) {
        console.error("WS message error", err);
      }
    };
    ws.onerror = (err) => console.error("WS error", err);
    ws.onclose = () => console.log("WebSocket closed");
    return () => ws.close();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#0f172a" barStyle="light-content" />

      {/* ---------- Header ---------- */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Code Human</Text>
          <Text style={styles.headerSubtitle}>Live Camera Monitor</Text>
        </View>
        <TouchableOpacity
          onPress={openNotifications}
          style={styles.iconWrapper}
        >
          <Ionicons name="notifications-outline" size={26} color="#fff" />
          {hasUnread && <View style={styles.notificationDot} />}
        </TouchableOpacity>
      </View>

      {/* ---------- LIVE Camera ---------- */}
      <View style={styles.cameraWrapper}>
        <Text style={styles.liveTextStatic}>LIVE STREAMING:</Text>
        <View style={styles.cameraContainer}>
          <WebView
            source={{ uri: ESP32_STREAM_URL }}
            style={styles.cameraFeed}
            scrollEnabled={false}
            bounces={false}
            androidLayerType="hardware"
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
          />
        </View>
      </View>

      {/* ---------- Controls ---------- */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={openRFID}>
          <Ionicons name="add-circle-outline" size={22} color="#fff" />
          <Text style={styles.controlText}>Add RFID ID</Text>
        </TouchableOpacity>
      </View>

      {/* ---------- Notification Sidebar ---------- */}
      {showNotifications && (
        <>
          <TouchableOpacity
            style={styles.overlay}
            onPress={closeNotifications}
          />
          <Animated.View style={[styles.sidebar, { left: notifAnim }]}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>Notifications</Text>
              <TouchableOpacity onPress={closeNotifications}>
                <Text style={styles.close}>✕</Text>
              </TouchableOpacity>
            </View>
            {notifications.length === 0 ? (
              <View style={{ padding: 20 }}>
                <Text style={{ color: "#6b7280" }}>No notifications yet</Text>
              </View>
            ) : (
              notifications.map((note: Notification, idx: number) => (
                <View key={idx} style={styles.notificationCard}>
                  <Text style={styles.notificationText}>
                    {note.type === "intrusion_image"
                      ? `Intrusion detected: ${note.card_uid ?? "Unknown"}`
                      : note.type === "access_denied"
                        ? `Access denied: ${note.card_uid ?? "Unknown"}`
                        : note.type === "door_locked"
                          ? "Door locked!"
                          : note.type === "attendance"
                            ? `Attendance marked: ${note.card_uid ?? "Unknown"}`
                            : JSON.stringify(note)}
                  </Text>
                </View>
              ))
            )}
          </Animated.View>
        </>
      )}

      {/* ---------- RFID Drawer ---------- */}
      {showRFID && (
        <>
          <TouchableOpacity style={styles.overlay} onPress={closeRFID} />
          <Animated.View style={[styles.rfidSidebar, { bottom: rfidAnim }]}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>Add RFID ID</Text>
              <TouchableOpacity onPress={closeRFID}>
                <Text style={styles.close}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={{ padding: 20 }}>
              <Text style={{ fontSize: 14, marginBottom: 6 }}>Username</Text>
              <TextInput
                style={styles.inputBox}
                placeholder="Enter username"
                placeholderTextColor="#94a3b8"
                value={username}
                onChangeText={setUsername}
              />

              <Text style={{ fontSize: 14, marginBottom: 6 }}>RFID ID</Text>
              <TextInput
                style={styles.inputBox}
                placeholder="Enter RFID ID"
                placeholderTextColor="#94a3b8"
                value={cardId}
                onChangeText={setCardId}
              />

              <View style={{ flexDirection: "row", marginTop: 12 }}>
                <TouchableOpacity
                  style={[styles.controlButton, { flex: 1, marginRight: 8 }]}
                  onPress={handleAddRfid}
                  disabled={saving}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={20}
                    color="#fff"
                  />
                  <Text style={styles.controlText}>
                    {saving ? "Saving..." : "Save RFID ID"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.controlButton,
                    { flex: 1, backgroundColor: "#64748b" },
                  ]}
                  onPress={() => {
                    setUsername("");
                    setCardId("");
                  }}
                >
                  <Ionicons name="trash-outline" size={20} color="#fff" />
                  <Text style={styles.controlText}>Clear</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 16 }} />

              <Text style={styles.registeredTitle}>Registered Users</Text>
              <View style={styles.usersContainer}>
                {users.length === 0 ? (
                  <Text style={styles.emptyText}>No users found</Text>
                ) : (
                  users.map((user, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.userRow,
                        idx === users.length - 1 && {
                          borderBottomWidth: 0,
                        },
                      ]}
                    >
                      <Text style={styles.username}>{user.username}</Text>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                        }}
                      >
                        <Text style={styles.rfid}>{user.rfid}</Text>
                        <TouchableOpacity
                          onPress={() => handleDelete(user.rfid)}
                          style={{ marginLeft: 12, padding: 4 }}
                        >
                          <Ionicons name="trash" size={18} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          </Animated.View>
        </>
      )}

      {/* ---------- Toast ---------- */}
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
            {toastNotification.type === "intrusion_image"
              ? `Intrusion detected: ${toastNotification.card_uid ?? "Unknown"}`
              : toastNotification.type === "access_denied"
                ? `Access denied: ${toastNotification.card_uid ?? "Unknown"}`
                : toastNotification.type === "door_locked"
                  ? "Door locked!"
                  : toastNotification.type === "attendance"
                    ? `Attendance marked: ${toastNotification.card_uid ?? "Unknown"}`
                    : JSON.stringify(toastNotification)}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

/* ==================== Styles ==================== */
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
  cameraWrapper: { margin: 16 },
  liveTextStatic: {
    color: "#ef4444",
    fontWeight: "bold",
    fontSize: 16,
    marginBottom: 6,
    marginLeft: 8,
  },
  cameraContainer: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#000",
    elevation: 4,
    height: 250,
  },
  cameraFeed: { flex: 1 },
  controls: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  controlButton: {
    backgroundColor: "#0f172a",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  controlText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  overlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  rfidSidebar: {
    position: "absolute",
    left: 0,
    width,
    height: "100%",
    backgroundColor: "#fff",
    paddingTop: 50,
    elevation: 12,
  },
  sidebar: {
    position: "absolute",
    top: 0,
    width: width * 0.85,
    height: "100%",
    backgroundColor: "#fff",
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
  inputBox: {
    height: 50,
    borderWidth: 1,
    borderColor: "#cbd5f5",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  registeredTitle: { fontSize: 16, fontWeight: "600", marginBottom: 10 },
  usersContainer: {
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    padding: 12,
  },
  userRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  username: { color: "#0f172a", fontWeight: "500" },
  rfid: { color: "#475569" },
  emptyText: {
    color: "#64748b",
    textAlign: "center",
    paddingVertical: 10,
  },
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
