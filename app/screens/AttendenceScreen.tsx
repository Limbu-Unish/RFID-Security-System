import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import React, { useEffect, useRef, useState } from "react";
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
import {
  Notification,
  useNotifications,
} from "../contexts/NotificationContext";

const { width } = Dimensions.get("window");
const BACKEND = "http://10.37.253.239:8000";
const TOTAL_DAYS_IN_MONTH = 30;

// -------------------- Typed hook --------------------
interface MonthlyRow {
  owner_name: string;
  period: string;
  present: number;
  absent: number;
  percent_attendance: number;
}

function useMonthlyAttendance() {
  const [data, setData] = useState<MonthlyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const res = await axios.get<MonthlyRow[]>(
          `${BACKEND}/api/get-attendance-summary/`,
          { timeout: 5000 },
        );
        setData(res.data);
      } catch (err) {
        console.error("fetch monthly summary", err);
        setData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
    const interval = setInterval(fetchSummary, 5000);
    return () => clearInterval(interval);
  }, []);

  return { data, loading };
}

// -------------------- AttendanceScreen --------------------
export default function AttendanceScreen() {
  const { data: rawData, loading } = useMonthlyAttendance();
  const { notifications, hasUnread, markAsRead } = useNotifications();

  const [showSidebar, setShowSidebar] = useState(false);
  const slideAnim = useRef(new Animated.Value(width)).current;

  const [selYear, setSelYear] = useState(new Date().getFullYear());
  const [selMonth, setSelMonth] = useState(new Date().getMonth() + 1);

  // -------------------- Sidebar --------------------
  const openSidebar = () => {
    setShowSidebar(true);
    markAsRead(); // mark all as read globally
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

  // Filtered data
  const selectedPeriod = `${selYear}-${String(selMonth).padStart(2, "0")}`;
  const filtered = rawData
    .filter((r) => r.period === selectedPeriod)
    .map((r) => ({
      ...r,
      percent_attendance: Math.round((r.present / TOTAL_DAYS_IN_MONTH) * 100),
    }));

  const renderItem = ({ item }: { item: MonthlyRow }) => (
    <View style={styles.row}>
      <Text style={[styles.cell, styles.cellOwner]}>{item.owner_name}</Text>
      <Text style={[styles.cell, styles.cellNum]}>{item.present}</Text>
      <Text style={[styles.cell, styles.cellPct]}>
        {item.percent_attendance}%
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#0f172a" barStyle="light-content" />

      {/* ---------------- Header ---------------- */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Code Human</Text>
          <Text style={styles.headerSubtitle}>Monthly Attendance</Text>
        </View>

        <TouchableOpacity onPress={openSidebar} style={styles.iconWrapper}>
          <Ionicons name="notifications-outline" size={26} color="#fff" />
          {hasUnread && <View style={styles.notificationDot} />}
        </TouchableOpacity>
      </View>

      {/* ---------------- Year / Month Picker ---------------- */}
      <View style={styles.pickerRow}>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setSelYear((y) => y - 1)}
        >
          <Text style={styles.pickerBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.pickerValue}>{selYear}</Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setSelYear((y) => y + 1)}
        >
          <Text style={styles.pickerBtnText}>›</Text>
        </TouchableOpacity>

        <View style={{ width: 24 }} />

        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setSelMonth((m) => (m === 1 ? 12 : m - 1))}
        >
          <Text style={styles.pickerBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.pickerValue}>
          {new Date(2000, selMonth - 1).toLocaleString("default", {
            month: "short",
          })}
        </Text>
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setSelMonth((m) => (m === 12 ? 1 : m + 1))}
        >
          <Text style={styles.pickerBtnText}>›</Text>
        </TouchableOpacity>
      </View>

      {/* ---------------- Table ---------------- */}
      {loading ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Loading…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No records for {selectedPeriod}</Text>
        </View>
      ) : (
        <View style={styles.tableWrapper}>
          <View style={[styles.row, styles.headerRow]}>
            <Text style={[styles.cell, styles.cellOwner, styles.headerText]}>
              Owner
            </Text>
            <Text style={[styles.cell, styles.cellNum, styles.headerText]}>
              Total Attendance
            </Text>
            <Text style={[styles.cell, styles.cellPct, styles.headerText]}>
              Attendance %
            </Text>
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => `${item.owner_name}-${item.period}`}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
          />
        </View>
      )}

      {/* ---------------- Sidebar ---------------- */}
      {showSidebar && (
        <>
          <TouchableOpacity
            style={styles.overlay}
            activeOpacity={1}
            onPress={closeSidebar}
          />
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
              notifications.map((note: Notification, idx: number) => (
                <View key={idx} style={styles.notificationCard}>
                  <Text style={styles.notificationText}>
                    {note.type === "intrusion_image"
                      ? `Intrusion detected: ${note.card_uid}`
                      : note.type === "access_denied"
                        ? `Access denied: ${note.card_uid}`
                        : note.type === "door_locked"
                          ? "Door locked!"
                          : note.type === "attendance"
                            ? `Attendance marked: ${note.card_uid}`
                            : JSON.stringify(note)}
                  </Text>
                </View>
              ))
            )}
          </Animated.View>
        </>
      )}
    </View>
  );
}

/* -------------------- Styles (unchanged) -------------------- */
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
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    backgroundColor: "#f1f5f9",
  },
  pickerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center",
  },
  pickerBtnText: { color: "#fff", fontSize: 20, lineHeight: 22 },
  pickerValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0f172a",
    marginHorizontal: 12,
    minWidth: 60,
    textAlign: "center",
  },
  centerBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 16, color: "#6b7280" },
  tableWrapper: { flex: 1, padding: 12 },
  list: { paddingBottom: 20 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 10,
    alignItems: "center",
  },
  headerRow: { backgroundColor: "#f1f5f9", borderRadius: 6, marginBottom: 4 },
  cell: { fontSize: 14, color: "#0f172a" },
  headerText: { fontWeight: "600", color: "#334555" },
  cellOwner: { flex: 2, textAlign: "left", paddingLeft: 8 },
  cellNum: { flex: 1, textAlign: "center" },
  cellPct: {
    flex: 1.2,
    textAlign: "center",
    fontWeight: "600",
    color: "#16a34a",
  },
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
