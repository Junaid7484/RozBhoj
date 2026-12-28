import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import api from "../services/api";

type Meal = {
  _id: string;
  mealType: "breakfast" | "lunch" | "dinner";
  startTime: string;
  endTime: string;
  isActive: boolean;
};

const mealInfo = {
  breakfast: { title: "Breakfast", icon: "🌅" },
  lunch: { title: "Lunch", icon: "☀️" },
  dinner: { title: "Dinner", icon: "🌙" },
};

export default function StaffMealScheduleScreen() {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [messName, setMessName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSchedule = useCallback(async () => {
    try {
      const profileResponse = await api.get("/staff/me");

      const mess = profileResponse.data?.mess;

      const messId = mess?._id || mess?.id;

      if (!messId) {
        throw new Error("Assigned mess not found.");
      }

      setMessName(mess.name || "My Mess");

      const scheduleResponse = await api.get(`/messes/${messId}/meals`);

      const data = scheduleResponse.data;

      const mealList = Array.isArray(data)
        ? data
        : data?.meals || data?.data?.meals || data?.data || [];

      if (!Array.isArray(mealList)) {
        throw new Error("Invalid meal schedule response.");
      }

      setMeals(mealList);
    } catch (error: any) {
      Alert.alert(
        "Schedule Error",
        error?.response?.data?.message ||
          error?.message ||
          "Unable to load meal schedule.",
      );
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);
      await loadSchedule();
      setLoading(false);
    };

    initialize();
  }, [loadSchedule]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadSchedule();
    setRefreshing(false);
  };

  const getMealInfo = (mealType: string) => {
    return (
      mealInfo[mealType as keyof typeof mealInfo] || {
        title: mealType,
        icon: "🍽️",
      }
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading meal schedule...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#6D4AFF"]}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.heading}>Meal Schedule</Text>
          <Text style={styles.subtitle}>
            View daily meal timings for your assigned mess.
          </Text>
        </View>

        <View style={styles.messCard}>
          <Text style={styles.messLabel}>ASSIGNED MESS</Text>
          <Text style={styles.messName}>{messName}</Text>
        </View>

        <Text style={styles.sectionTitle}>Today's Meal Timings</Text>

        {meals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Meal Schedule Available</Text>
            <Text style={styles.emptyText}>
              Your administrator has not added any meal timings yet.
            </Text>
          </View>
        ) : (
          meals.map((meal) => {
            const info = getMealInfo(meal.mealType);

            return (
              <View key={meal._id} style={styles.mealCard}>
                <View style={styles.mealHeader}>
                  <View style={styles.mealIcon}>
                    <Text style={styles.mealEmoji}>{info.icon}</Text>
                  </View>

                  <View style={styles.mealDetails}>
                    <Text style={styles.mealName}>{info.title}</Text>
                    <Text style={styles.mealTime}>
                      {meal.startTime} - {meal.endTime}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      meal.isActive ? styles.activeBadge : styles.inactiveBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        meal.isActive ? styles.activeText : styles.inactiveText,
                      ]}
                    >
                      {meal.isActive ? "Active" : "Inactive"}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Staff Information</Text>
          <Text style={styles.noticeText}>
            These timings are managed by your mess administrator. Contact the
            administrator if any timing needs to be changed.
          </Text>
        </View>

        <Text style={styles.footer}>RozBhoj · Mess Management System</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F4FA",
  },
  loadingText: {
    color: "#858197",
    marginTop: 12,
  },
  content: {
    padding: 20,
    paddingBottom: 35,
  },
  header: {
    marginBottom: 22,
  },
  heading: {
    fontSize: 27,
    fontWeight: "900",
    color: "#24213A",
  },
  subtitle: {
    fontSize: 13,
    color: "#858197",
    marginTop: 7,
    lineHeight: 20,
  },
  messCard: {
    backgroundColor: "#EDE8FF",
    padding: 19,
    borderRadius: 17,
    marginBottom: 25,
  },
  messLabel: {
    color: "#6D4AFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  messName: {
    color: "#3D287F",
    fontSize: 19,
    fontWeight: "900",
    marginTop: 7,
  },
  sectionTitle: {
    color: "#24213A",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 14,
  },
  mealCard: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 16,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: "#ECEAF2",
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  mealIcon: {
    width: 49,
    height: 49,
    borderRadius: 14,
    backgroundColor: "#F0EBFF",
    alignItems: "center",
    justifyContent: "center",
  },
  mealEmoji: {
    fontSize: 23,
  },
  mealDetails: {
    flex: 1,
    marginLeft: 13,
  },
  mealName: {
    color: "#29263D",
    fontSize: 16,
    fontWeight: "900",
    textTransform: "capitalize",
  },
  mealTime: {
    color: "#858197",
    fontSize: 13,
    marginTop: 5,
    fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeBadge: {
    backgroundColor: "#DCFCE7",
  },
  inactiveBadge: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 10,
    fontWeight: "900",
  },
  activeText: {
    color: "#15803D",
  },
  inactiveText: {
    color: "#DC2626",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 16,
    alignItems: "center",
  },
  emptyTitle: {
    color: "#29263D",
    fontSize: 16,
    fontWeight: "900",
  },
  emptyText: {
    color: "#858197",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  notice: {
    backgroundColor: "#FEF3C7",
    padding: 17,
    borderRadius: 15,
    marginTop: 15,
  },
  noticeTitle: {
    color: "#92400E",
    fontWeight: "900",
    marginBottom: 6,
  },
  noticeText: {
    color: "#92400E",
    fontSize: 12,
    lineHeight: 19,
  },
  footer: {
    textAlign: "center",
    color: "#A09BAD",
    fontSize: 11,
    marginTop: 25,
  },
});
