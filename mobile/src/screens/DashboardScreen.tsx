import React, { useCallback, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";

export default function DashboardScreen({ navigation }: any) {
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const response = await api.get("/notifications?page=1&limit=1");

      const count =
        response.data?.unreadCount ?? response.data?.data?.unreadCount ?? 0;

      setUnreadCount(Number(count) || 0);
    } catch (error) {
      console.log("Unread notification count error:", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadUnreadNotifications();
    }, [loadUnreadNotifications]),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.name}>{user?.name || "User"}</Text>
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

            {/* Profile Avatar */}
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.name?.charAt(0)?.toUpperCase() || "R"}
              </Text>
            </View>
          </View>
        </View>

        {/* Welcome Banner */}
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>RozBhoj</Text>
          <Text style={styles.bannerSubtitle}>
            Your mess, smarter and simpler.
          </Text>
          <Text style={styles.role}>Account: {user?.role?.toUpperCase()}</Text>
        </View>

        {/* Dashboard */}
        <Text style={styles.sectionTitle}>Your mess dashboard</Text>

        {/* Attendance Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Attendance</Text>
          <Text style={styles.cardDescription}>
            View your meal attendance records and track your daily attendance.
          </Text>
        </View>

        {/* QR Scanner Button */}
        <TouchableOpacity
          style={styles.scanButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AttendanceScanner")}
        >
          <Text style={styles.scanButtonText}>Scan QR for Attendance</Text>
        </TouchableOpacity>

        {/* Attendance History */}
        <TouchableOpacity
          style={styles.historyButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AttendanceHistory")}
        >
          <Text style={styles.historyButtonText}>View Attendance History</Text>
        </TouchableOpacity>

        {/* Today's Menu */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("DailyMenu")}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>🍽️</Text>
            <Text style={styles.cardTitle}>Today's Menu</Text>
          </View>

          <Text style={styles.cardDescription}>
            Check what's being served today for breakfast, lunch and dinner.
          </Text>

          <Text style={styles.linkText}>View Today's Menu →</Text>
        </TouchableOpacity>

        {/* Subscription */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("Subscription")}
        >
          <Text style={styles.cardTitle}>Subscription</Text>

          <Text style={styles.cardDescription}>
            View your monthly mess subscription and payment status.
          </Text>

          <Text style={styles.linkText}>View Subscription →</Text>
        </TouchableOpacity>

        {/* Meal Schedule */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("MealSchedule")}
        >
          <Text style={styles.cardTitle}>Meal Schedule</Text>

          <Text style={styles.cardDescription}>
            View breakfast, lunch and dinner timings configured by your mess.
          </Text>

          <Text style={styles.linkText}>View Meal Schedule →</Text>
        </TouchableOpacity>

        {/* Complaints & Feedback */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("Complaint")}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>📢</Text>
            <Text style={styles.cardTitle}>Complaints & Feedback</Text>
          </View>

          <Text style={styles.cardDescription}>
            Submit complaints, share feedback and track responses from your mess
            administration.
          </Text>

          <Text style={styles.linkText}>Manage Complaints →</Text>
        </TouchableOpacity>

        {/* Logout */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={logout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F7FF",
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 26,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  greeting: {
    fontSize: 14,
    color: "#77758A",
  },
  name: {
    fontSize: 24,
    fontWeight: "800",
    color: "#201D35",
    marginTop: 4,
  },
  bellButton: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8E1FF",
    position: "relative",
  },
  bellIcon: {
    fontSize: 23,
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
  avatar: {
    height: 48,
    width: 48,
    borderRadius: 16,
    backgroundColor: "#6D4AFF",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "800",
  },
  banner: {
    backgroundColor: "#6D4AFF",
    padding: 24,
    borderRadius: 20,
    marginBottom: 28,
  },
  bannerTitle: {
    fontSize: 27,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  bannerSubtitle: {
    color: "#E9E3FF",
    fontSize: 14,
    marginTop: 7,
  },
  role: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#201D35",
    marginBottom: 14,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 19,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cardIcon: {
    fontSize: 22,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#302D43",
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: "#858194",
    marginTop: 7,
  },
  scanButton: {
    backgroundColor: "#6D4AFF",
    padding: 17,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    elevation: 3,
    shadowColor: "#6D4AFF",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 3,
    },
  },
  scanButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  historyButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#6D4AFF",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 18,
  },
  historyButtonText: {
    color: "#6D4AFF",
    fontSize: 15,
    fontWeight: "700",
  },
  linkText: {
    color: "#6D4AFF",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 12,
  },
  logoutButton: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E1D9FF",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 15,
    backgroundColor: "#FFFFFF",
  },
  logoutText: {
    color: "#6D4AFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
