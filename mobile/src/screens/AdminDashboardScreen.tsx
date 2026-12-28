import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useFocusEffect } from "@react-navigation/native";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

type DashboardData = {
  totalMesses: number;
  totalStudents: number;
  totalStaff: number;
  activeSubscriptions: number;
  todayAttendance: {
    total: number;
    breakfast: number;
    lunch: number;
    dinner: number;
  };
};

export default function AdminDashboardScreen({ navigation }: any) {
  const { user, logout } = useAuth();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadDashboard = async () => {
    try {
      const response = await api.get("/admin/dashboard");
      setDashboard(response.data.dashboard);
    } catch (error: any) {
      console.error(
        "Admin dashboard error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load dashboard.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const response = await api.get("/notifications?page=1&limit=1");

      const count =
        response.data?.unreadCount ?? response.data?.data?.unreadCount ?? 0;

      setUnreadCount(Number(count) || 0);
    } catch (error: any) {
      console.log(
        "Admin unread notification error:",
        error.response?.data || error.message,
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
      loadUnreadNotifications();
    }, [loadUnreadNotifications]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
    loadUnreadNotifications();
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: logout,
      },
    ]);
  };

  const stats = [
    {
      label: "Total Students",
      value: dashboard?.totalStudents ?? 0,
      color: "#6D4AFF",
    },
    {
      label: "Mess Staff",
      value: dashboard?.totalStaff ?? 0,
      color: "#0891B2",
    },
    {
      label: "Total Messes",
      value: dashboard?.totalMesses ?? 0,
      color: "#D97706",
    },
    {
      label: "Active Subscriptions",
      value: dashboard?.activeSubscriptions ?? 0,
      color: "#16A34A",
    },
  ];

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerInfo}>
            <Text style={styles.brand}>RozBhoj</Text>
            <Text style={styles.heading}>Admin Dashboard</Text>
            <Text style={styles.welcome}>Welcome, {user?.name || "Admin"}</Text>
          </View>

          <View style={styles.headerActions}>
            {/* Notification Bell */}
            <TouchableOpacity
              style={styles.bellButton}
              activeOpacity={0.8}
              onPress={() => navigation.navigate("Notifications")}
            >
              <Text style={styles.bellIcon}>🔔</Text>

              {unreadCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Logout */}
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Overview */}
        <Text style={styles.sectionTitle}>Overview</Text>

        <View style={styles.statsGrid}>
          {stats.map((item) => (
            <View key={item.label} style={styles.statCard}>
              <View style={[styles.statDot, { backgroundColor: item.color }]} />
              <Text style={styles.statValue}>{item.value}</Text>
              <Text style={styles.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Attendance */}
        <View style={styles.attendanceCard}>
          <Text style={styles.attendanceTitle}>Today's Attendance</Text>

          <Text style={styles.attendanceTotal}>
            {dashboard?.todayAttendance?.total ?? 0}
          </Text>

          <Text style={styles.attendanceSubtitle}>
            Total meals recorded today
          </Text>

          <View style={styles.mealRow}>
            <MealCount
              title="Breakfast"
              count={dashboard?.todayAttendance?.breakfast ?? 0}
              emoji="🌅"
            />

            <MealCount
              title="Lunch"
              count={dashboard?.todayAttendance?.lunch ?? 0}
              emoji="☀️"
            />

            <MealCount
              title="Dinner"
              count={dashboard?.todayAttendance?.dinner ?? 0}
              emoji="🌙"
            />
          </View>
        </View>

        {/* Management */}
        <Text style={styles.sectionTitle}>Management</Text>

        <View style={styles.menuGrid}>
          <MenuButton
            title="Manage Students"
            subtitle="View and manage students"
            onPress={() => navigation.navigate("AdminStudents")}
          />

          <MenuButton
            title="Manage Staff"
            subtitle="Create, view and manage mess employees"
            onPress={() => navigation.navigate("AdminStaff")}
          />

          <MenuButton
            title="Manage Mess"
            subtitle="Create, edit and manage mess facilities"
            onPress={() => navigation.navigate("AdminMess")}
          />

          <MenuButton
            title="Manage Subscriptions"
            subtitle="Manage student plans and payments"
            onPress={() => navigation.navigate("AdminSubscriptions")}
          />

          <MenuButton
            title="Generate QR"
            subtitle="Generate attendance QR codes"
            onPress={() => navigation.navigate("AdminQRGenerator")}
          />

          <MenuButton
            title="Attendance Reports"
            subtitle="View daily and date-wise attendance reports"
            onPress={() => navigation.navigate("AdminAttendanceReports")}
          />

          <MenuButton
            title="Student Attendance Analytics"
            subtitle="View attendance percentage and low-attendance students"
            onPress={() => navigation.navigate("AdminStudentAnalytics")}
          />

          <MenuButton
            title="Meal Schedule"
            subtitle="Manage meal timings"
            onPress={() => navigation.navigate("AdminMealSchedule")}
          />

          <MenuButton
            title="Daily Menu"
            subtitle="Manage food menu"
            onPress={() => navigation.navigate("AdminMenu")}
          />

          <MenuButton
            title="Complaints"
            subtitle="Review student feedback"
            onPress={() => navigation.navigate("AdminComplaint")}
          />

          <MenuButton
            title="Send Announcement"
            subtitle="Send notifications to all students of a mess"
            onPress={() => navigation.navigate("AdminAnnouncement")}
          />
        </View>

        <Text style={styles.footer}>RozBhoj • Mess Management System</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function MealCount({
  title,
  count,
  emoji,
}: {
  title: string;
  count: number;
  emoji: string;
}) {
  return (
    <View style={styles.mealItem}>
      <Text style={styles.mealEmoji}>{emoji}</Text>
      <Text style={styles.mealCount}>{count}</Text>
      <Text style={styles.mealTitle}>{title}</Text>
    </View>
  );
}

function MenuButton({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.menuButton}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={styles.menuTitle}>{title}</Text>
      <Text style={styles.menuSubtitle}>{subtitle}</Text>
      <Text style={styles.menuArrow}>→</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7FC",
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7FC",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  headerInfo: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginLeft: 8,
  },
  brand: {
    fontSize: 15,
    fontWeight: "800",
    color: "#6D4AFF",
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#1E1B4B",
    marginTop: 5,
  },
  welcome: {
    color: "#64748B",
    marginTop: 5,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E1FF",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellIcon: {
    fontSize: 22,
  },
  notificationBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  logoutButton: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  logoutText: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 12,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#1E1B4B",
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 25,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    elevation: 2,
  },
  statDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginBottom: 12,
  },
  statValue: {
    fontSize: 27,
    fontWeight: "800",
    color: "#1E1B4B",
  },
  statLabel: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 5,
  },
  attendanceCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 28,
  },
  attendanceTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  attendanceTotal: {
    color: "#FFFFFF",
    fontSize: 42,
    fontWeight: "900",
    marginTop: 12,
  },
  attendanceSubtitle: {
    color: "#E9E4FF",
    fontSize: 12,
  },
  mealRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#927CFF",
    paddingTop: 18,
  },
  mealItem: {
    alignItems: "center",
    flex: 1,
  },
  mealEmoji: {
    fontSize: 20,
  },
  mealCount: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 7,
  },
  mealTitle: {
    color: "#E9E4FF",
    fontSize: 11,
    marginTop: 4,
  },
  menuGrid: {
    gap: 12,
  },
  menuButton: {
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E9E7F5",
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E1B4B",
  },
  menuSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 5,
  },
  menuArrow: {
    position: "absolute",
    right: 18,
    top: 22,
    fontSize: 20,
    color: "#6D4AFF",
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 30,
  },
});
