import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";

export default function LoginScreen() {
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }

    try {
      setSubmitting(true);
      await login(email, password);
    } catch (error: any) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to log in. Please try again.";

      Alert.alert("Login failed", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.content}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoText}>R</Text>
        </View>

        <Text style={styles.brand}>RozBhoj</Text>
        <Text style={styles.heading}>Welcome back!</Text>
        <Text style={styles.subtitle}>
          Sign in to manage your mess account.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={[styles.button, submitting && styles.disabledButton]}
            onPress={handleLogin}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>Smart Mess Management</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F7FF",
    justifyContent: "center",
    padding: 24,
  },
  content: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  logoText: {
    fontSize: 36,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  brand: {
    fontSize: 28,
    fontWeight: "800",
    color: "#6D4AFF",
    textAlign: "center",
  },
  heading: {
    fontSize: 25,
    fontWeight: "700",
    color: "#17152B",
    textAlign: "center",
    marginTop: 30,
  },
  subtitle: {
    fontSize: 14,
    color: "#77758A",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 32,
  },
  form: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 22,
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#302D43",
    marginBottom: 9,
    marginTop: 8,
  },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: "#E8E5F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: "#17152B",
    backgroundColor: "#FCFBFF",
    marginBottom: 15,
  },
  button: {
    height: 54,
    borderRadius: 12,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  footer: {
    textAlign: "center",
    color: "#9995A8",
    fontSize: 12,
    marginTop: 30,
  },
});
