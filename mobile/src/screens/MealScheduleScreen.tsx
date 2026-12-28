import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import api from "../services/api";

type Meal = {
  _id?: string;
  mealType: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
};

const mealInfo: Record<
  string,
  { title: string; emoji: string; description: string }
> = {
  breakfast: {
    title: "Breakfast",
    emoji: "🌅",
    description: "Start your day with a healthy breakfast.",
  },
  lunch: {
    title: "Lunch",
    emoji: "☀️",
    description: "Enjoy your afternoon meal.",
  },
  dinner: {
    title: "Dinner",
    emoji: "🌙",
    description: "Finish your day with dinner.",
  },
};

export default function MealScheduleScreen() {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchMeals = useCallback(async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      // Get the student's subscriptions to identify their mess.
      const subscriptionResponse = await api.get("/subscriptions/me");
      const subscriptionData = subscriptionResponse.data;

      const subscriptions = Array.isArray(subscriptionData)
        ? subscriptionData
        : subscriptionData?.subscriptions ||
          subscriptionData?.data?.subscriptions ||
          [];

      const activeSubscription = subscriptions.find(
        (item: any) =>
          item.status === "active" && item.paymentStatus === "paid",
      );

      if (!activeSubscription?.mess) {
        setMeals([]);
        setError("No active mess subscription found.");
        return;
      }

      const messId =
        typeof activeSubscription.mess === "string"
          ? activeSubscription.mess
          : activeSubscription.mess._id;

      if (!messId) {
        setMeals([]);
        setError("Mess information is unavailable.");
        return;
      }

      const response = await api.get(`/messes/${messId}/meals`);
      const data = response.data;

      const mealList = Array.isArray(data)
        ? data
        : data?.meals || data?.data?.meals || [];

      setMeals(
        Array.isArray(mealList)
          ? mealList.sort(
              (a: Meal, b: Meal) =>
                ["breakfast", "lunch", "dinner"].indexOf(a.mealType) -
                ["breakfast", "lunch", "dinner"].indexOf(b.mealType),
            )
          : [],
      );
    } catch (err: any) {
      setError(err?.response?.data?.message || "Unable to load meal schedule.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMeals();
  }, [fetchMeals]);

  const renderMeal = (meal: Meal) => {
    const info = mealInfo[meal.mealType] || {
      title: meal.mealType,
      emoji: "🍽️",
      description: "Mess meal schedule.",
    };

    return (
      <View style={styles.mealCard} key={meal._id || meal.mealType}>
        <View style={styles.mealHeader}>
          <View style={styles.mealIcon}>
            <Text style={styles.emoji}>{info.emoji}</Text>
          </View>

          <View style={styles.mealTitleContainer}>
            <Text style={styles.mealTitle}>{info.title}</Text>
            <Text style={styles.mealDescription}>{info.description}</Text>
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

        <View style={styles.timeContainer}>
          <View>
            <Text style={styles.timeLabel}>START TIME</Text>
            <Text style={styles.timeValue}>{meal.startTime}</Text>
          </View>

          <Text style={styles.timeDivider}>—</Text>

          <View>
            <Text style={styles.timeLabel}>END TIME</Text>
            <Text style={styles.timeValue}>{meal.endTime}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchMeals(true)}
            tintColor="#6D4AFF"
          />
        }
      >
        <Text style={styles.heading}>Meal Schedule</Text>

        <Text style={styles.subtitle}>
          Check your daily breakfast, lunch and dinner timings.
        </Text>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#6D4AFF"
            style={styles.loader}
          />
        ) : null}

        {error ? (
          <View style={styles.messageCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {!loading && !error && meals.length === 0 ? (
          <View style={styles.messageCard}>
            <Text style={styles.emptyText}>
              No meal schedules are available.
            </Text>
          </View>
        ) : null}

        {meals.map(renderMeal)}

        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>Important Note</Text>
          <Text style={styles.noteText}>
            Please arrive during the scheduled meal timings and scan your
            attendance QR code to mark your meal.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  content: {
    padding: 20,
    paddingBottom: 35,
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: "#211B3A",
  },
  subtitle: {
    fontSize: 14,
    color: "#77728A",
    marginTop: 6,
    marginBottom: 23,
    lineHeight: 21,
  },
  mealCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    marginBottom: 15,
    elevation: 2,
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  mealIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F0EBFF",
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: {
    fontSize: 24,
  },
  mealTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  mealTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#29233F",
  },
  mealDescription: {
    color: "#888398",
    fontSize: 11,
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeBadge: {
    backgroundColor: "#E6F7ED",
  },
  inactiveBadge: {
    backgroundColor: "#FCEAEA",
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
  },
  activeText: {
    color: "#168447",
  },
  inactiveText: {
    color: "#C0392B",
  },
  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#F0EEF5",
    justifyContent: "space-around",
  },
  timeLabel: {
    fontSize: 10,
    color: "#888398",
    fontWeight: "700",
  },
  timeValue: {
    fontSize: 19,
    fontWeight: "800",
    color: "#6D4AFF",
    marginTop: 5,
  },
  timeDivider: {
    fontSize: 20,
    color: "#B7B2C7",
  },
  noteCard: {
    backgroundColor: "#EEE9FF",
    borderRadius: 15,
    padding: 17,
    marginTop: 10,
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#5635C7",
  },
  noteText: {
    fontSize: 12,
    lineHeight: 19,
    color: "#625A7C",
    marginTop: 7,
  },
  messageCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    marginBottom: 15,
  },
  errorText: {
    color: "#C0392B",
    textAlign: "center",
  },
  emptyText: {
    color: "#77728A",
    textAlign: "center",
  },
  loader: {
    marginVertical: 25,
  },
});
