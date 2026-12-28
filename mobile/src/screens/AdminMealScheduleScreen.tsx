import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import api from "../services/api";

type Mess = {
  _id: string;
  name: string;
  code: string;
};

type Meal = {
  _id?: string;
  mealType: "breakfast" | "lunch" | "dinner";
  startTime: string;
  endTime: string;
  isActive: boolean;
  sortOrder: number;
};

const DEFAULT_MEALS: Meal[] = [
  {
    mealType: "breakfast",
    startTime: "07:00",
    endTime: "09:00",
    isActive: true,
    sortOrder: 1,
  },
  {
    mealType: "lunch",
    startTime: "12:00",
    endTime: "14:00",
    isActive: true,
    sortOrder: 2,
  },
  {
    mealType: "dinner",
    startTime: "19:00",
    endTime: "21:00",
    isActive: true,
    sortOrder: 3,
  },
];

const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

export default function AdminMealScheduleScreen() {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [selectedMessId, setSelectedMessId] = useState("");
  const [meals, setMeals] = useState<Meal[]>(DEFAULT_MEALS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMesses();
  }, []);

  const loadMesses = async () => {
    try {
      setLoading(true);

      const response = await api.get("/messes");
      const data = response.data?.messes || [];

      setMesses(data);

      if (data.length > 0) {
        setSelectedMessId(data[0]._id);
        await loadMeals(data[0]._id);
      } else {
        setMeals([]);
      }
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load messes.",
      );
    } finally {
      setLoading(false);
    }
  };

  const loadMeals = async (messId: string) => {
    try {
      const response = await api.get(`/messes/${messId}/meals`);
      const serverMeals: Meal[] = response.data?.meals || [];

      const mergedMeals = DEFAULT_MEALS.map((defaultMeal) => {
        const existing = serverMeals.find(
          (meal) => meal.mealType === defaultMeal.mealType,
        );

        return existing ? { ...defaultMeal, ...existing } : { ...defaultMeal };
      });

      setMeals(mergedMeals);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load meal schedules.",
      );
    }
  };

  const selectMess = async (messId: string) => {
    setSelectedMessId(messId);
    await loadMeals(messId);
  };

  const updateMeal = (
    mealType: Meal["mealType"],
    field: keyof Meal,
    value: string | boolean,
  ) => {
    setMeals((previous) =>
      previous.map((meal) =>
        meal.mealType === mealType ? { ...meal, [field]: value } : meal,
      ),
    );
  };

  const saveSchedule = async () => {
    if (!selectedMessId) {
      Alert.alert("Select Mess", "Please select a mess first.");
      return;
    }

    const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

    for (const meal of meals) {
      if (
        !timePattern.test(meal.startTime) ||
        !timePattern.test(meal.endTime)
      ) {
        Alert.alert(
          "Invalid Time",
          `Enter valid 24-hour times for ${MEAL_LABELS[meal.mealType]}. Example: 07:30`,
        );
        return;
      }

      if (meal.startTime >= meal.endTime) {
        Alert.alert(
          "Invalid Time",
          `${MEAL_LABELS[meal.mealType]} end time must be later than its start time.`,
        );
        return;
      }
    }

    try {
      setSaving(true);

      const payload = meals.map((meal) => ({
        mealType: meal.mealType,
        startTime: meal.startTime,
        endTime: meal.endTime,
        isActive: meal.isActive,
      }));

      const response = await api.put(`/messes/${selectedMessId}/meals`, {
        meals: payload,
      });

      Alert.alert(
        "Success",
        response.data?.message || "Meal schedule updated successfully.",
      );

      await loadMeals(selectedMessId);
    } catch (error: any) {
      Alert.alert(
        "Update Failed",
        error.response?.data?.message || "Unable to update meal schedule.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading meal schedules...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Manage Meal Schedule</Text>
        <Text style={styles.subtitle}>
          Configure breakfast, lunch and dinner timings.
        </Text>

        {/* Mess Selection */}
        <Text style={styles.sectionTitle}>Select Mess</Text>

        {messes.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No mess found. Create a mess first.
            </Text>
          </View>
        ) : (
          <View style={styles.messList}>
            {messes.map((mess) => (
              <TouchableOpacity
                key={mess._id}
                style={[
                  styles.messItem,
                  selectedMessId === mess._id && styles.selectedMess,
                ]}
                onPress={() => selectMess(mess._id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.messName,
                    selectedMessId === mess._id && styles.selectedMessText,
                  ]}
                >
                  {mess.name}
                </Text>

                <Text
                  style={[
                    styles.messCode,
                    selectedMessId === mess._id && styles.selectedMessText,
                  ]}
                >
                  {mess.code}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Meal Configuration */}
        {meals.map((meal) => (
          <View key={meal.mealType} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <View>
                <Text style={styles.mealTitle}>
                  {MEAL_LABELS[meal.mealType]}
                </Text>
                <Text style={styles.mealSubtitle}>
                  Configure meal availability
                </Text>
              </View>

              <View style={styles.switchContainer}>
                <Text style={styles.activeLabel}>
                  {meal.isActive ? "Active" : "Disabled"}
                </Text>
                <Switch
                  value={meal.isActive}
                  onValueChange={(value) =>
                    updateMeal(meal.mealType, "isActive", value)
                  }
                  trackColor={{ false: "#D8D5E2", true: "#B7A8FF" }}
                  thumbColor={meal.isActive ? "#6D4AFF" : "#F4F3F8"}
                />
              </View>
            </View>

            <View style={styles.timeRow}>
              <View style={styles.timeField}>
                <Text style={styles.inputLabel}>Start Time</Text>
                <TextInput
                  style={styles.timeInput}
                  value={meal.startTime}
                  onChangeText={(value) =>
                    updateMeal(meal.mealType, "startTime", value)
                  }
                  placeholder="07:00"
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>

              <View style={styles.timeField}>
                <Text style={styles.inputLabel}>End Time</Text>
                <TextInput
                  style={styles.timeInput}
                  value={meal.endTime}
                  onChangeText={(value) =>
                    updateMeal(meal.mealType, "endTime", value)
                  }
                  placeholder="09:00"
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>
            </View>
          </View>
        ))}

        {messes.length > 0 && (
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.disabledButton]}
            onPress={saveSchedule}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Meal Schedule</Text>
            )}
          </TouchableOpacity>
        )}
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
    padding: 20,
    paddingBottom: 40,
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F7FF",
  },
  loadingText: {
    marginTop: 12,
    color: "#77758A",
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: "#201D35",
  },
  subtitle: {
    fontSize: 14,
    color: "#858194",
    marginTop: 7,
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#302D43",
    marginBottom: 12,
  },
  messList: {
    marginBottom: 22,
  },
  messItem: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EFEDF5",
    padding: 15,
    borderRadius: 13,
    marginBottom: 9,
  },
  selectedMess: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  messName: {
    color: "#302D43",
    fontSize: 15,
    fontWeight: "700",
  },
  messCode: {
    color: "#858194",
    fontSize: 12,
    marginTop: 4,
  },
  selectedMessText: {
    color: "#FFFFFF",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 14,
    marginBottom: 20,
  },
  emptyText: {
    color: "#858194",
    textAlign: "center",
  },
  mealCard: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mealTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#302D43",
  },
  mealSubtitle: {
    fontSize: 12,
    color: "#858194",
    marginTop: 4,
  },
  switchContainer: {
    alignItems: "center",
  },
  activeLabel: {
    fontSize: 11,
    color: "#77758A",
    marginBottom: 3,
  },
  timeRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  timeField: {
    flex: 1,
  },
  inputLabel: {
    color: "#77758A",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 7,
  },
  timeInput: {
    backgroundColor: "#F8F7FF",
    borderWidth: 1,
    borderColor: "#E8E4F2",
    borderRadius: 10,
    padding: 13,
    color: "#302D43",
    fontSize: 16,
    fontWeight: "700",
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    padding: 17,
    borderRadius: 13,
    alignItems: "center",
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
