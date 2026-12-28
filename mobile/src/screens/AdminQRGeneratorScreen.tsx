import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import api from "../services/api";

type Mess = {
  _id: string;
  name: string;
  collegeName?: string;
  code?: string;
  isActive: boolean;
};

type MealType = "breakfast" | "lunch" | "dinner";

const MEALS: { label: string; value: MealType }[] = [
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
];

export default function AdminQRGeneratorScreen({ navigation }: any) {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [selectedMessId, setSelectedMessId] = useState("");
  const [selectedMeal, setSelectedMeal] = useState<MealType>("breakfast");
  const [qrToken, setQrToken] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [loadingMesses, setLoadingMesses] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const refreshLock = useRef(false);

  const loadMesses = useCallback(async () => {
    try {
      setLoadingMesses(true);
      setErrorMessage("");

      const response = await api.get("/messes");
      const list: Mess[] = response.data?.messes || [];
      const activeMesses = list.filter((mess) => mess.isActive);

      setMesses(activeMesses);

      if (activeMesses.length > 0) {
        setSelectedMessId((current) =>
          activeMesses.some((mess) => mess._id === current)
            ? current
            : activeMesses[0]._id,
        );
      } else {
        setSelectedMessId("");
        setQrToken("");
        setErrorMessage(
          "No active mess found. Create or activate a mess first.",
        );
      }
    } catch (error: any) {
      setErrorMessage(
        error.response?.data?.message ||
          "Unable to load messes. Please check your connection and login.",
      );
    } finally {
      setLoadingMesses(false);
    }
  }, []);

  const generateQR = useCallback(async () => {
    if (!selectedMessId || refreshLock.current) return;

    refreshLock.current = true;
    setGenerating(true);
    setErrorMessage("");

    try {
      const response = await api.post(`/attendance/qr/${selectedMessId}`, {
        mealType: selectedMeal,
      });

      const token = response.data?.qrToken;

      if (!token) {
        throw new Error("The server did not return a QR token.");
      }

      setQrToken(token);
      setCountdown(30);
    } catch (error: any) {
      setQrToken("");
      setCountdown(0);

      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to generate attendance QR.";

      setErrorMessage(message);
    } finally {
      setGenerating(false);
      refreshLock.current = false;
    }
  }, [selectedMessId, selectedMeal]);

  useEffect(() => {
    loadMesses();
  }, [loadMesses]);

  useEffect(() => {
    setQrToken("");
    setCountdown(0);

    if (selectedMessId) {
      generateQR();
    }
  }, [selectedMessId, selectedMeal, generateQR]);

  useEffect(() => {
    if (!qrToken) return;

    const timer = setInterval(() => {
      setCountdown((previous) => {
        if (previous <= 6) {
          if (!refreshLock.current) {
            setTimeout(() => generateQR(), 0);
          }
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrToken, generateQR]);

  const handleManualRefresh = () => {
    if (!selectedMessId) {
      Alert.alert("Select a mess", "Please select a mess first.");
      return;
    }

    generateQR();
  };

  const selectedMess = messes.find((mess) => mess._id === selectedMessId);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Attendance QR</Text>
          <Text style={styles.headerSubtitle}>
            Generate a live QR code for meal attendance
          </Text>
        </View>

        {/* Manage Meal Schedule */}
        <TouchableOpacity
          style={styles.manageScheduleButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AdminMealSchedule")}
        >
          <View style={styles.manageButtonContent}>
            <Text style={styles.manageScheduleTitle}>Manage Meal Schedule</Text>
            <Text style={styles.manageScheduleSubtitle}>
              Configure breakfast, lunch and dinner timings
            </Text>
          </View>
          <Text style={styles.manageScheduleArrow}>→</Text>
        </TouchableOpacity>

        {/* Manage Daily Menu */}
        <TouchableOpacity
          style={styles.manageScheduleButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AdminMenu")}
        >
          <View style={styles.manageButtonContent}>
            <Text style={styles.manageScheduleTitle}>Manage Daily Menu</Text>
            <Text style={styles.manageScheduleSubtitle}>
              Create and publish breakfast, lunch and dinner menus
            </Text>
          </View>
          <Text style={styles.manageScheduleArrow}>→</Text>
        </TouchableOpacity>

        {/* Manage Complaints */}
        <TouchableOpacity
          style={styles.complaintButton}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AdminComplaint")}
        >
          <View style={styles.manageButtonContent}>
            <Text style={styles.complaintTitle}>Manage Student Complaints</Text>
            <Text style={styles.manageScheduleSubtitle}>
              View complaints, reply to students and update their status
            </Text>
          </View>
          <Text style={styles.complaintArrow}>→</Text>
        </TouchableOpacity>

        {/* Select Mess */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Mess</Text>

          {loadingMesses ? (
            <ActivityIndicator size="large" color="#6D4AFF" />
          ) : messes.length === 0 ? (
            <Text style={styles.emptyText}>No active mess is available.</Text>
          ) : (
            messes.map((mess) => (
              <TouchableOpacity
                key={mess._id}
                style={[
                  styles.option,
                  selectedMessId === mess._id && styles.selectedOption,
                ]}
                onPress={() => setSelectedMessId(mess._id)}
                activeOpacity={0.8}
              >
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle}>{mess.name}</Text>
                  <Text style={styles.optionSubtitle}>
                    {mess.collegeName || mess.code || "Active mess"}
                  </Text>
                </View>

                <Text style={styles.radio}>
                  {selectedMessId === mess._id ? "●" : "○"}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Select Meal */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Meal</Text>

          <View style={styles.mealContainer}>
            {MEALS.map((meal) => (
              <TouchableOpacity
                key={meal.value}
                style={[
                  styles.mealButton,
                  selectedMeal === meal.value && styles.selectedMealButton,
                ]}
                onPress={() => setSelectedMeal(meal.value)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.mealText,
                    selectedMeal === meal.value && styles.selectedMealText,
                  ]}
                >
                  {meal.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Live QR */}
        <View style={styles.qrCard}>
          <Text style={styles.qrHeading}>Live Attendance QR</Text>

          <Text style={styles.qrSubheading}>
            {selectedMess?.name || "Select a mess"} · {selectedMeal}
          </Text>

          {generating && !qrToken ? (
            <View style={styles.qrPlaceholder}>
              <ActivityIndicator size="large" color="#6D4AFF" />
              <Text style={styles.placeholderText}>
                Generating secure QR code...
              </Text>
            </View>
          ) : qrToken ? (
            <>
              <View style={styles.qrBox}>
                <QRCode
                  value={qrToken}
                  size={220}
                  backgroundColor="#FFFFFF"
                  color="#171717"
                />
              </View>

              <View style={styles.timerContainer}>
                <Text style={styles.timerLabel}>QR refreshes in</Text>
                <Text style={styles.timerValue}>{countdown}s</Text>
              </View>

              <Text style={styles.qrInstruction}>
                Ask students to scan this QR code from their RozBhoj app. Each
                code expires automatically.
              </Text>
            </>
          ) : (
            <View style={styles.qrPlaceholder}>
              <Text style={styles.placeholderText}>
                {errorMessage || "Select a mess and meal to generate a QR."}
              </Text>
            </View>
          )}

          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}

          <TouchableOpacity
            style={[
              styles.refreshButton,
              (!selectedMessId || generating) && styles.disabledButton,
            ]}
            onPress={handleManualRefresh}
            disabled={!selectedMessId || generating}
            activeOpacity={0.8}
          >
            {generating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.refreshButtonText}>Refresh QR Code</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Important Note */}
        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>Important</Text>
          <Text style={styles.noteText}>
            QR generation is allowed only during the selected meal's active
            schedule. Default timings are Breakfast 07:00–09:00, Lunch
            12:00–14:00 and Dinner 19:00–21:00 (India time).
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 35,
  },
  header: {
    marginBottom: 20,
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
  headerTitle: {
    color: "#17152B",
    fontSize: 27,
    fontWeight: "800",
  },
  headerSubtitle: {
    color: "#77738B",
    fontSize: 14,
    marginTop: 5,
  },
  manageScheduleButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#6D4AFF",
    borderRadius: 16,
    padding: 17,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  complaintButton: {
    backgroundColor: "#F2EEFF",
    borderWidth: 1.5,
    borderColor: "#8B72F5",
    borderRadius: 16,
    padding: 17,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  manageButtonContent: {
    flex: 1,
    paddingRight: 10,
  },
  manageScheduleTitle: {
    color: "#6D4AFF",
    fontSize: 16,
    fontWeight: "800",
  },
  complaintTitle: {
    color: "#5735C5",
    fontSize: 16,
    fontWeight: "800",
  },
  manageScheduleSubtitle: {
    color: "#858197",
    fontSize: 12,
    marginTop: 5,
  },
  manageScheduleArrow: {
    color: "#6D4AFF",
    fontSize: 25,
    fontWeight: "800",
    marginLeft: 10,
  },
  complaintArrow: {
    color: "#5735C5",
    fontSize: 25,
    fontWeight: "800",
    marginLeft: 10,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 17,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#24213A",
    marginBottom: 13,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 13,
    borderWidth: 1,
    borderColor: "#E9E7F0",
    borderRadius: 12,
    marginBottom: 9,
  },
  selectedOption: {
    borderColor: "#6D4AFF",
    backgroundColor: "#F5F1FF",
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#29263D",
  },
  optionSubtitle: {
    color: "#858197",
    fontSize: 12,
    marginTop: 4,
  },
  radio: {
    color: "#6D4AFF",
    fontSize: 21,
    marginLeft: 10,
  },
  emptyText: {
    color: "#77738B",
    fontSize: 14,
  },
  mealContainer: {
    flexDirection: "row",
    gap: 8,
  },
  mealButton: {
    flex: 1,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: "#E8E5F0",
    borderRadius: 11,
    alignItems: "center",
  },
  selectedMealButton: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  mealText: {
    color: "#625E73",
    fontSize: 12,
    fontWeight: "700",
  },
  selectedMealText: {
    color: "#FFFFFF",
  },
  qrCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  qrHeading: {
    fontSize: 20,
    color: "#211E36",
    fontWeight: "800",
  },
  qrSubheading: {
    color: "#77738B",
    fontSize: 13,
    marginTop: 6,
    marginBottom: 20,
    textTransform: "capitalize",
    textAlign: "center",
  },
  qrBox: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#ECEAF2",
  },
  qrPlaceholder: {
    height: 250,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  placeholderText: {
    color: "#77738B",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 21,
  },
  timerContainer: {
    marginTop: 18,
    alignItems: "center",
  },
  timerLabel: {
    color: "#77738B",
    fontSize: 13,
  },
  timerValue: {
    color: "#6D4AFF",
    fontSize: 29,
    fontWeight: "900",
    marginTop: 3,
  },
  qrInstruction: {
    color: "#77738B",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 12,
  },
  errorText: {
    color: "#D93636",
    fontSize: 13,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 19,
  },
  refreshButton: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  refreshButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  noteCard: {
    backgroundColor: "#FFF8E8",
    borderRadius: 14,
    padding: 15,
  },
  noteTitle: {
    color: "#8A5B00",
    fontWeight: "800",
    fontSize: 14,
    marginBottom: 5,
  },
  noteText: {
    color: "#806B43",
    fontSize: 12,
    lineHeight: 19,
  },
});
