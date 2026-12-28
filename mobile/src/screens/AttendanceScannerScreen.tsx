import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import api from "../services/api";

export default function AttendanceScannerScreen({ navigation }: any) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (!scanning || submitting) return;

    setScanning(false);
    setSubmitting(true);
    setMessage("Verifying your attendance...");

    try {
      const response = await api.post("/attendance/scan", {
        qrToken: data,
      });

      setMessage(response.data?.message || "Attendance marked successfully!");

      Alert.alert(
        "Attendance Successful",
        response.data?.message || "Your meal attendance has been recorded.",
        [
          {
            text: "Done",
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.message ||
        "Unable to verify QR code. Please try again.";

      setMessage(errorMessage);

      Alert.alert("Attendance Failed", errorMessage, [
        {
          text: "Scan Again",
          onPress: () => {
            setMessage("");
            setScanning(true);
          },
        },
        {
          text: "Go Back",
          onPress: () => navigation.goBack(),
        },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.info}>Checking camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Camera Permission Required</Text>
        <Text style={styles.info}>
          Allow camera access to scan the mess attendance QR code.
        </Text>

        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow Camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>‹ Back</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Scan Attendance</Text>
        <View style={{ width: 55 }} />
      </View>

      <View style={styles.instruction}>
        <Text style={styles.title}>Scan Mess QR Code</Text>
        <Text style={styles.info}>
          Place the mess QR code inside the scanning frame.
        </Text>
      </View>

      <View style={styles.cameraContainer}>
        {scanning && !submitting ? (
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ["qr"],
            }}
            onBarcodeScanned={handleBarcodeScanned}
          />
        ) : (
          <View style={styles.cameraPlaceholder}>
            {submitting ? (
              <>
                <ActivityIndicator size="large" color="#6D4AFF" />
                <Text style={styles.info}>{message}</Text>
              </>
            ) : (
              <Text style={styles.info}>{message}</Text>
            )}
          </View>
        )}

        {scanning && (
          <View pointerEvents="none" style={styles.overlay}>
            <View style={styles.scanFrame} />
          </View>
        )}
      </View>

      <View style={styles.bottom}>
        <Text style={styles.bottomText}>
          Only scan the active QR code displayed by your mess staff.
        </Text>

        {!scanning && !submitting && (
          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              setMessage("");
              setScanning(true);
            }}
          >
            <Text style={styles.buttonText}>Scan Again</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F7FF",
  },
  center: {
    flex: 1,
    backgroundColor: "#F8F7FF",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  header: {
    height: 60,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  back: {
    color: "#6D4AFF",
    fontSize: 16,
    fontWeight: "700",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#201D35",
  },
  instruction: {
    alignItems: "center",
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#201D35",
    textAlign: "center",
  },
  info: {
    fontSize: 14,
    color: "#77758A",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 21,
  },
  cameraContainer: {
    flex: 1,
    marginHorizontal: 20,
    marginVertical: 15,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#17152B",
  },
  camera: {
    flex: 1,
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  scanFrame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 22,
    backgroundColor: "transparent",
  },
  bottom: {
    padding: 25,
    alignItems: "center",
  },
  bottomText: {
    fontSize: 13,
    color: "#77758A",
    textAlign: "center",
    lineHeight: 20,
  },
  button: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 20,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
});
