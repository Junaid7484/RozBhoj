import React from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";

export default function StaffDashboardScreen({ navigation }: any) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  const staffFeatures = [
    {
      title: "Generate Attendance QR",
      subtitle: "Generate a QR code for student meal attendance",
      screen: "StaffQRGenerator",
      icon: "▦",
    },
    {
      title: "Today's Meal Schedule",
      subtitle: "Check breakfast, lunch and dinner timings",
      screen: "StaffMealSchedule",
      icon: "◷",
    },
    {
      title: "Attendance Records",
      subtitle: "View student meal attendance",
      screen: "StaffAttendance",
      icon: "✓",
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>RozBhoj</Text>
            <Text style={styles.headerSubtitle}>Mess Staff Panel</Text>
          </View>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Welcome Card */}
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeLabel}>STAFF DASHBOARD</Text>

          <Text style={styles.welcomeTitle}>
            Welcome, {user?.name || "Staff"}!
          </Text>

          <Text style={styles.welcomeSubtitle}>
            Manage daily mess activities from one place.
          </Text>
        </View>

        {/* Staff Features */}
        <Text style={styles.sectionTitle}>Staff Services</Text>

        {staffFeatures.map((feature) => (
          <TouchableOpacity
            key={feature.screen}
            style={styles.featureCard}
            activeOpacity={0.8}
            onPress={() => navigation.navigate(feature.screen)}
          >
            <View style={styles.featureIcon}>
              <Text style={styles.featureIconText}>{feature.icon}</Text>
            </View>

            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>{feature.title}</Text>

              <Text style={styles.featureSubtitle}>{feature.subtitle}</Text>
            </View>

            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>
        ))}

        {/* Staff Information */}
        <View style={styles.profileCard}>
          <Text style={styles.profileHeading}>Staff Information</Text>

          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Name</Text>
            <Text style={styles.profileValue}>
              {user?.name || "Not available"}
            </Text>
          </View>

          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Email</Text>
            <Text style={styles.profileValue}>
              {user?.email || "Not available"}
            </Text>
          </View>

          <View style={styles.profileRow}>
            <Text style={styles.profileLabel}>Role</Text>
            <Text style={styles.roleBadge}>MESS STAFF</Text>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>RozBhoj · Mess Management System</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  container: {
    padding: 20,
    paddingBottom: 35,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  brand: {
    color: "#6D4AFF",
    fontSize: 27,
    fontWeight: "900",
  },
  headerSubtitle: {
    color: "#858197",
    fontSize: 13,
    marginTop: 3,
  },
  logoutButton: {
    backgroundColor: "#FDECEC",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  logoutText: {
    color: "#D93636",
    fontWeight: "800",
  },
  welcomeCard: {
    backgroundColor: "#6D4AFF",
    padding: 23,
    borderRadius: 20,
    marginBottom: 27,
  },
  welcomeLabel: {
    color: "#DED6FF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
    marginTop: 12,
  },
  welcomeSubtitle: {
    color: "#EAE5FF",
    fontSize: 13,
    marginTop: 7,
    lineHeight: 20,
  },
  sectionTitle: {
    color: "#24213A",
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 14,
  },
  featureCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECEAF2",
  },
  featureIcon: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: "#F0EBFF",
    alignItems: "center",
    justifyContent: "center",
  },
  featureIconText: {
    color: "#6D4AFF",
    fontSize: 23,
    fontWeight: "900",
  },
  featureContent: {
    flex: 1,
    marginLeft: 13,
    marginRight: 8,
  },
  featureTitle: {
    color: "#29263D",
    fontSize: 14,
    fontWeight: "800",
  },
  featureSubtitle: {
    color: "#858197",
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },
  arrow: {
    color: "#6D4AFF",
    fontSize: 23,
    fontWeight: "800",
  },
  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 18,
    marginTop: 12,
  },
  profileHeading: {
    color: "#24213A",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 15,
  },
  profileRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F0EEF5",
  },
  profileLabel: {
    color: "#858197",
    fontSize: 13,
  },
  profileValue: {
    color: "#29263D",
    fontSize: 13,
    fontWeight: "700",
    maxWidth: "65%",
    textAlign: "right",
  },
  roleBadge: {
    color: "#6D4AFF",
    fontSize: 11,
    fontWeight: "900",
  },
  footer: {
    textAlign: "center",
    color: "#A09BAD",
    fontSize: 11,
    marginTop: 25,
  },
});
