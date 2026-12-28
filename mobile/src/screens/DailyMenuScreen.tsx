import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import api from "../services/api";

type MealType = "breakfast" | "lunch" | "dinner";

type MenuItem = {
  _id: string;
  date: string;
  mealType: MealType;
  items: string[];
  description?: string;
  isPublished: boolean;
};

const MEALS: {
  value: MealType;
  label: string;
  icon: string;
  time: string;
}[] = [
  {
    value: "breakfast",
    label: "Breakfast",
    icon: "☀️",
    time: "Morning meal",
  },
  {
    value: "lunch",
    label: "Lunch",
    icon: "🍛",
    time: "Afternoon meal",
  },
  {
    value: "dinner",
    label: "Dinner",
    icon: "🌙",
    time: "Evening meal",
  },
];

const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const extractMenus = (data: any): MenuItem[] => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.menus)) return data.menus;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.menus)) return data.data.menus;

  return [];
};

export default function DailyMenuScreen({ navigation }: any) {
  const [date, setDate] = useState(getToday());
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadMenus = useCallback(
    async (showLoader = true) => {
      try {
        if (showLoader) setLoading(true);

        setErrorMessage("");

        const response = await api.get("/menus/my", {
          params: { date },
        });

        const menuList = extractMenus(response.data);

        setMenus(menuList.filter((menu) => menu.isPublished === true));
      } catch (error: any) {
        setMenus([]);

        setErrorMessage(
          error.response?.data?.message ||
            "Unable to load today's menu. Please try again.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [date],
  );

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadMenus(false);
  };

  const handleDateSearch = () => {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);

    if (!validDate) {
      Alert.alert(
        "Invalid date",
        "Please enter the date in YYYY-MM-DD format.",
      );
      return;
    }

    loadMenus();
  };

  const selectedDateIsToday = date === getToday();

  const getMenu = (mealType: MealType) =>
    menus.find((menu) => menu.mealType === mealType);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Today's Menu</Text>

          <Text style={styles.subtitle}>
            Check what is being served in your mess.
          </Text>
        </View>

        {/* Date Selection */}
        <View style={styles.dateCard}>
          <Text style={styles.dateTitle}>Select Date</Text>

          <TextInput
            style={styles.dateInput}
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#9994AA"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />

          <View style={styles.dateActions}>
            <TouchableOpacity
              style={styles.searchButton}
              onPress={handleDateSearch}
              activeOpacity={0.8}
            >
              <Text style={styles.searchButtonText}>View Menu</Text>
            </TouchableOpacity>

            {!selectedDateIsToday && (
              <TouchableOpacity
                style={styles.todayButton}
                onPress={() => setDate(getToday())}
              >
                <Text style={styles.todayButtonText}>Today</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Loading */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6D4AFF" />
            <Text style={styles.loadingText}>Loading mess menu...</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Unable to load menu</Text>
            <Text style={styles.errorText}>{errorMessage}</Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => loadMenus()}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Meal Cards */}
            {MEALS.map((meal) => {
              const menu = getMenu(meal.value);

              return (
                <View key={meal.value} style={styles.mealCard}>
                  <View style={styles.mealHeader}>
                    <View style={styles.mealIconContainer}>
                      <Text style={styles.mealIcon}>{meal.icon}</Text>
                    </View>

                    <View style={styles.mealHeading}>
                      <Text style={styles.mealTitle}>{meal.label}</Text>
                      <Text style={styles.mealTime}>{meal.time}</Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        menu ? styles.availableBadge : styles.unavailableBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          menu ? styles.availableText : styles.unavailableText,
                        ]}
                      >
                        {menu ? "Available" : "Not published"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.mealDivider} />

                  {menu ? (
                    <>
                      <Text style={styles.itemsHeading}>Today's Food</Text>

                      {menu.items.map((item, index) => (
                        <View
                          key={`${menu._id}-${index}`}
                          style={styles.foodItem}
                        >
                          <Text style={styles.foodBullet}>•</Text>
                          <Text style={styles.foodText}>{item}</Text>
                        </View>
                      ))}

                      {menu.description ? (
                        <View style={styles.descriptionBox}>
                          <Text style={styles.descriptionLabel}>
                            Note from mess
                          </Text>
                          <Text style={styles.descriptionText}>
                            {menu.description}
                          </Text>
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <Text style={styles.emptyMealText}>
                      The menu for this meal has not been published yet.
                    </Text>
                  )}
                </View>
              );
            })}

            <View style={styles.footerNote}>
              <Text style={styles.footerText}>
                Menu information is provided by your mess administration.
              </Text>
            </View>
          </>
        )}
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
    padding: 18,
    paddingBottom: 35,
  },

  header: {
    marginBottom: 22,
  },

  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingRight: 15,
    marginBottom: 8,
  },

  backText: {
    color: "#6D4AFF",
    fontSize: 16,
    fontWeight: "700",
  },

  title: {
    color: "#17152B",
    fontSize: 28,
    fontWeight: "900",
  },

  subtitle: {
    color: "#77738B",
    fontSize: 14,
    marginTop: 6,
  },

  dateCard: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 18,
    marginBottom: 18,
  },

  dateTitle: {
    color: "#29263D",
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 11,
  },

  dateInput: {
    borderWidth: 1,
    borderColor: "#E5E1EF",
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: "#29263D",
    fontSize: 15,
  },

  dateActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },

  searchButton: {
    flex: 1,
    backgroundColor: "#6D4AFF",
    padding: 13,
    borderRadius: 11,
    alignItems: "center",
  },

  searchButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },

  todayButton: {
    paddingHorizontal: 18,
    justifyContent: "center",
    backgroundColor: "#F1EDFF",
    borderRadius: 11,
  },

  todayButtonText: {
    color: "#6D4AFF",
    fontWeight: "800",
  },

  loadingContainer: {
    padding: 45,
    alignItems: "center",
  },

  loadingText: {
    color: "#77738B",
    marginTop: 12,
    fontSize: 14,
  },

  errorCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },

  errorTitle: {
    color: "#C53030",
    fontSize: 17,
    fontWeight: "800",
  },

  errorText: {
    color: "#77738B",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },

  retryButton: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 16,
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },

  mealCard: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 18,
    marginBottom: 16,
  },

  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  mealIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F1EDFF",
    justifyContent: "center",
    alignItems: "center",
  },

  mealIcon: {
    fontSize: 24,
  },

  mealHeading: {
    flex: 1,
    marginLeft: 12,
  },

  mealTitle: {
    color: "#24213A",
    fontSize: 17,
    fontWeight: "900",
  },

  mealTime: {
    color: "#89849A",
    fontSize: 12,
    marginTop: 3,
  },

  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  availableBadge: {
    backgroundColor: "#E7F8EF",
  },

  unavailableBadge: {
    backgroundColor: "#F2F0F5",
  },

  statusText: {
    fontSize: 10,
    fontWeight: "800",
  },

  availableText: {
    color: "#16834C",
  },

  unavailableText: {
    color: "#77738B",
  },

  mealDivider: {
    height: 1,
    backgroundColor: "#EFEDF4",
    marginVertical: 16,
  },

  itemsHeading: {
    color: "#29263D",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
  },

  foodItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 9,
  },

  foodBullet: {
    color: "#6D4AFF",
    fontSize: 20,
    marginRight: 9,
    lineHeight: 22,
  },

  foodText: {
    flex: 1,
    color: "#555166",
    fontSize: 14,
    lineHeight: 22,
  },

  descriptionBox: {
    backgroundColor: "#F7F5FF",
    borderRadius: 11,
    padding: 12,
    marginTop: 8,
  },

  descriptionLabel: {
    color: "#6D4AFF",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  descriptionText: {
    color: "#625E73",
    fontSize: 13,
    lineHeight: 20,
  },

  emptyMealText: {
    color: "#89849A",
    fontSize: 13,
    lineHeight: 20,
  },

  footerNote: {
    padding: 14,
    alignItems: "center",
  },

  footerText: {
    color: "#89849A",
    fontSize: 12,
    textAlign: "center",
  },
});
