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

type MealType = "breakfast" | "lunch" | "dinner";

const meals: { label: string; value: MealType }[] = [
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
];

export default function StaffQRGeneratorScreen() {
  const [messId, setMessId] = useState("");
  const [messName, setMessName] = useState("");
  const [selectedMeal, setSelectedMeal] = useState<MealType>("breakfast");
  const [qrToken, setQrToken] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [generating, setGenerating] = useState(false);

  const generatingRef = useRef(false);

  const loadStaffProfile = useCallback(async () => {
    try {
      setLoadingProfile(true);

      const response = await api.get("/staff/me");
      const data = response.data;

      const assignedMessId =
        data?.mess?._id ||
        data?.mess?.id ||
        data?.staff?.mess?._id ||
        data?.staff?.mess?.id;

      if (!assignedMessId) {
        throw new Error("Your assigned mess could not be found.");
      }

      setMessId(String(assignedMessId));
      setMessName(data?.mess?.name || data?.staff?.mess?.name || "My Mess");
    } catch (error: any) {
      Alert.alert(
        "Profile Error",
        error?.response?.data?.message ||
          error?.message ||
          "Unable to load your staff profile.",
      );
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const generateQR = useCallback(
    async (meal: MealType = selectedMeal) => {
      if (!messId || generatingRef.current) return;

      try {
        generatingRef.current = true;
        setGenerating(true);

        const response = await api.post(`/attendance/qr/${messId}`, {
          mealType: meal,
        });

        const data = response.data;

        const token =
          data?.qrToken ||
          data?.token ||
          data?.qr?.token ||
          data?.data?.qrToken ||
          data?.data?.token;

        if (!token || typeof token !== "string") {
          throw new Error("The server did not return a valid QR token.");
        }

        const expiryValue =
          data?.expiresAt || data?.qr?.expiresAt || data?.data?.expiresAt;

        const expiresInValue =
          data?.expiresIn || data?.expiresInSeconds || data?.qr?.expiresIn;

        let duration = 30;

        if (expiryValue) {
          const expiryTime = new Date(expiryValue).getTime();

          if (Number.isFinite(expiryTime)) {
            duration = Math.max(1, Math.ceil((expiryTime - Date.now()) / 1000));
          }
        } else if (Number.isFinite(Number(expiresInValue))) {
          duration = Math.max(1, Number(expiresInValue));
        }

        setQrToken(token);
        setSecondsLeft(duration);
      } catch (error: any) {
        Alert.alert(
          "QR Generation Failed",
          error?.response?.data?.message ||
            error?.message ||
            "Unable to generate attendance QR.",
        );
        setQrToken("");
        setSecondsLeft(0);
      } finally {
        generatingRef.current = false;
        setGenerating(false);
      }
    },
    [messId, selectedMeal],
  );

  useEffect(() => {
    loadStaffProfile();
  }, [loadStaffProfile]);

  useEffect(() => {
    if (messId) {
      generateQR(selectedMeal);
    }
  }, [messId, selectedMeal, generateQR]);

  useEffect(() => {
    if (!qrToken || generating) return;

    const timer = setInterval(() => {
      setSecondsLeft((previous) => {
        if (previous <= 1) {
          return 0;
        }
        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrToken, generating]);

  useEffect(() => {
    if (qrToken && secondsLeft <= 5 && !generating) {
      generateQR(selectedMeal);
    }
  }, [secondsLeft, qrToken, generating, selectedMeal, generateQR]);

  const handleMealChange = (meal: MealType) => {
    if (meal === selectedMeal) return;

    setQrToken("");
    setSecondsLeft(0);
    setSelectedMeal(meal);
  };

  if (loadingProfile) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6D28D9" />
        <Text style={styles.loadingText}>Loading staff profile...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.heading}>Attendance QR</Text>
          <Text style={styles.subtitle}>
            Generate a QR code for students to mark their meal attendance.
          </Text>
        </View>

        <View style={styles.messCard}>
          <Text style={styles.smallLabel}>ASSIGNED MESS</Text>
          <Text style={styles.messName}>{messName}</Text>
        </View>

        <Text style={styles.sectionTitle}>Select Meal</Text>

        <View style={styles.mealContainer}>
          {meals.map((meal) => {
            const active = selectedMeal === meal.value;

            return (
              <TouchableOpacity
                key={meal.value}
                style={[styles.mealButton, active && styles.mealButtonActive]}
                onPress={() => handleMealChange(meal.value)}
              >
                <Text
                  style={[
                    styles.mealButtonText,
                    active && styles.mealButtonTextActive,
                  ]}
                >
                  {meal.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.qrCard}>
          <Text style={styles.qrTitle}>
            {selectedMeal.charAt(0).toUpperCase() + selectedMeal.slice(1)}{" "}
            Attendance
          </Text>

          {generating && !qrToken ? (
            <View style={styles.qrPlaceholder}>
              <ActivityIndicator size="large" color="#6D28D9" />
              <Text style={styles.placeholderText}>
                Generating secure QR code...
              </Text>
            </View>
          ) : qrToken ? (
            <>
              <View style={styles.qrWrapper}>
                <QRCode
                  value={qrToken}
                  size={220}
                  backgroundColor="#FFFFFF"
                  color="#111827"
                />
              </View>

              <Text style={styles.timerLabel}>QR expires in</Text>
              <Text
                style={[styles.timer, secondsLeft <= 5 && styles.timerWarning]}
              >
                {secondsLeft}s
              </Text>

              <Text style={styles.instruction}>
                Ask students to scan this QR code using their RozBhoj app.
              </Text>
            </>
          ) : (
            <View style={styles.qrPlaceholder}>
              <Text style={styles.placeholderText}>
                No QR code available. Generate one to continue.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.refreshButton, generating && styles.disabledButton]}
            onPress={() => generateQR(selectedMeal)}
            disabled={generating}
          >
            {generating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.refreshButtonText}>Refresh QR Code</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Important</Text>
          <Text style={styles.noticeText}>
            Each QR code is temporary. Students must scan the currently
            displayed code during the selected meal's permitted time.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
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
    marginBottom: 22,
  },
  heading: {
    fontSize: 27,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    color: "#64748B",
    fontSize: 14,
    marginTop: 7,
    lineHeight: 21,
  },
  messCard: {
    backgroundColor: "#EDE9FE",
    padding: 17,
    borderRadius: 16,
    marginBottom: 25,
  },
  smallLabel: {
    color: "#6D28D9",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  messName: {
    color: "#4C1D95",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },
  mealContainer: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 22,
  },
  mealButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  mealButtonActive: {
    backgroundColor: "#6D28D9",
    borderColor: "#6D28D9",
  },
  mealButtonText: {
    fontWeight: "700",
    color: "#475569",
    fontSize: 13,
  },
  mealButtonTextActive: {
    color: "#FFFFFF",
  },
  qrCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  qrTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 22,
  },
  qrWrapper: {
    padding: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  qrPlaceholder: {
    height: 250,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  placeholderText: {
    color: "#64748B",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 21,
  },
  timerLabel: {
    color: "#64748B",
    marginTop: 20,
    fontSize: 13,
  },
  timer: {
    color: "#16A34A",
    fontSize: 30,
    fontWeight: "900",
    marginTop: 3,
  },
  timerWarning: {
    color: "#DC2626",
  },
  instruction: {
    color: "#64748B",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 12,
  },
  refreshButton: {
    backgroundColor: "#6D28D9",
    width: "100%",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.6,
  },
  refreshButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
  notice: {
    backgroundColor: "#FEF3C7",
    padding: 16,
    borderRadius: 14,
    marginTop: 20,
  },
  noticeTitle: {
    color: "#92400E",
    fontWeight: "800",
    marginBottom: 5,
  },
  noticeText: {
    color: "#92400E",
    fontSize: 13,
    lineHeight: 20,
  },
});
