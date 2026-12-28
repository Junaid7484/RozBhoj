import React from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";

import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useAuth } from "../context/AuthContext";

// Authentication
import LoginScreen from "../screens/LoginScreen";

// Student Screens
import DashboardScreen from "../screens/DashboardScreen";
import AttendanceScannerScreen from "../screens/AttendanceScannerScreen";
import AttendanceHistoryScreen from "../screens/AttendanceHistoryScreen";
import SubscriptionScreen from "../screens/SubscriptionScreen";
import MealScheduleScreen from "../screens/MealScheduleScreen";
import DailyMenuScreen from "../screens/DailyMenuScreen";
import ComplaintScreen from "../screens/ComplaintScreen";
import NotificationScreen from "../screens/NotificationScreen";

// Admin Screens
import AdminDashboardScreen from "../screens/AdminDashboardScreen";
import AdminQRGeneratorScreen from "../screens/AdminQRGeneratorScreen";
import AdminMealScheduleScreen from "../screens/AdminMealScheduleScreen";
import AdminMenuScreen from "../screens/AdminMenuScreen";
import AdminComplaintScreen from "../screens/AdminComplaintScreen";
import AdminStudentsScreen from "../screens/AdminStudentsScreen";
import AdminStaffScreen from "../screens/AdminStaffScreen";
import AdminMessScreen from "../screens/AdminMessScreen";
import AdminSubscriptionScreen from "../screens/AdminSubscriptionScreen";
import AdminAttendanceReportsScreen from "../screens/AdminAttendanceReportsScreen";
import AdminStudentAnalyticsScreen from "../screens/AdminStudentAnalyticsScreen";
import AdminAnnouncementScreen from "../screens/AdminAnnouncementScreen";

// Staff Screens
import StaffDashboardScreen from "../screens/StaffDashboardScreen";
import StaffQRGeneratorScreen from "../screens/StaffQRGeneratorScreen";
import StaffMealScheduleScreen from "../screens/StaffMealScheduleScreen";
import StaffAttendanceScreen from "../screens/StaffAttendanceScreen";

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {!user ? (
        <Stack.Screen name="Login" component={LoginScreen} />
      ) : user.role === "admin" ? (
        <>
          <Stack.Screen
            name="AdminDashboard"
            component={AdminDashboardScreen}
          />

          <Stack.Screen
            name="AdminAnnouncement"
            component={AdminAnnouncementScreen}
          />

          <Stack.Screen
            name="Notifications"
            component={NotificationScreen}
            options={{ title: "Notifications" }}
          />

          <Stack.Screen name="AdminStudents" component={AdminStudentsScreen} />

          <Stack.Screen name="AdminStaff" component={AdminStaffScreen} />

          <Stack.Screen name="AdminMess" component={AdminMessScreen} />

          <Stack.Screen
            name="AdminStudentAnalytics"
            component={AdminStudentAnalyticsScreen}
            options={{ title: "Student Analytics" }}
          />

          <Stack.Screen
            name="AdminSubscriptions"
            component={AdminSubscriptionScreen}
          />

          <Stack.Screen
            name="AdminQRGenerator"
            component={AdminQRGeneratorScreen}
          />

          <Stack.Screen
            name="AdminMealSchedule"
            component={AdminMealScheduleScreen}
          />

          <Stack.Screen name="AdminMenu" component={AdminMenuScreen} />

          <Stack.Screen
            name="AdminComplaint"
            component={AdminComplaintScreen}
          />

          <Stack.Screen
            name="AdminAttendanceReports"
            component={AdminAttendanceReportsScreen}
          />
        </>
      ) : user.role === "staff" ? (
        <>
          <Stack.Screen
            name="StaffDashboard"
            component={StaffDashboardScreen}
          />

          <Stack.Screen
            name="StaffQRGenerator"
            component={StaffQRGeneratorScreen}
          />

          <Stack.Screen
            name="StaffMealSchedule"
            component={StaffMealScheduleScreen}
          />

          <Stack.Screen
            name="StaffAttendance"
            component={StaffAttendanceScreen}
          />
        </>
      ) : (
        <>
          <Stack.Screen name="Dashboard" component={DashboardScreen} />

          <Stack.Screen
            name="AttendanceScanner"
            component={AttendanceScannerScreen}
          />

          <Stack.Screen
            name="AttendanceHistory"
            component={AttendanceHistoryScreen}
          />

          <Stack.Screen name="Subscription" component={SubscriptionScreen} />

          <Stack.Screen name="MealSchedule" component={MealScheduleScreen} />

          <Stack.Screen name="DailyMenu" component={DailyMenuScreen} />

          <Stack.Screen name="Complaint" component={ComplaintScreen} />

          <Stack.Screen
            name="Notifications"
            component={NotificationScreen}
            options={{ title: "Notifications" }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F4FA",
  },
});
