import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import api from "../services/api";

type Subscription = {
  _id: string;
  planName?: string;
  amount?: number;
  currency?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  transactionId?: string;
};

const formatDate = (value?: string) => {
  if (!value) return "Not available";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function SubscriptionScreen() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchSubscriptions = useCallback(async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const response = await api.get("/subscriptions/me");
      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data?.subscriptions || data?.data?.subscriptions || data?.data || [];

      setSubscriptions(Array.isArray(list) ? list : []);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Unable to load subscription information.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  const activeSubscription = subscriptions.find(
    (item) =>
      item.status?.toLowerCase() === "active" &&
      item.paymentStatus?.toLowerCase() === "paid",
  );

  const renderSubscription = ({ item }: { item: Subscription }) => (
    <View style={styles.historyCard}>
      <View style={styles.historyHeader}>
        <Text style={styles.planName}>
          {item.planName || "Mess Subscription"}
        </Text>

        <Text style={styles.status}>
          {item.status?.toUpperCase() || "UNKNOWN"}
        </Text>
      </View>

      <Text style={styles.amount}>
        {item.currency || "INR"} {Number(item.amount || 0).toFixed(2)}
      </Text>

      <Text style={styles.detail}>Start: {formatDate(item.startDate)}</Text>

      <Text style={styles.detail}>Expiry: {formatDate(item.endDate)}</Text>

      <Text style={styles.detail}>
        Payment: {item.paymentStatus || "Unknown"}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={subscriptions}
        keyExtractor={(item, index) => item._id || String(index)}
        renderItem={renderSubscription}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchSubscriptions(true)}
            tintColor="#6D4AFF"
          />
        }
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <Text style={styles.heading}>My Subscription</Text>
            <Text style={styles.subtitle}>
              Manage your mess membership and payment details.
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
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            {!loading && !error ? (
              <View style={styles.activeCard}>
                <Text style={styles.activeLabel}>CURRENT SUBSCRIPTION</Text>

                <Text style={styles.activeTitle}>
                  {activeSubscription?.planName || "No Active Plan"}
                </Text>

                <Text style={styles.activeAmount}>
                  {activeSubscription
                    ? `${activeSubscription.currency || "INR"} ${Number(
                        activeSubscription.amount || 0,
                      ).toFixed(2)}`
                    : "Subscribe to access mess meals"}
                </Text>

                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>
                    {activeSubscription ? "ACTIVE" : "INACTIVE"}
                  </Text>
                </View>

                {activeSubscription ? (
                  <View style={styles.activeDetails}>
                    <Text style={styles.activeDetail}>
                      Start Date: {formatDate(activeSubscription.startDate)}
                    </Text>

                    <Text style={styles.activeDetail}>
                      Expiry Date: {formatDate(activeSubscription.endDate)}
                    </Text>

                    <Text style={styles.activeDetail}>
                      Payment: {activeSubscription.paymentStatus}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Subscription History</Text>
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.messageCard}>
              <Text style={styles.emptyTitle}>No subscription history</Text>
              <Text style={styles.emptyText}>
                Your subscription records will appear here.
              </Text>
            </View>
          ) : null
        }
      />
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
    marginBottom: 22,
  },
  activeCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 22,
    marginBottom: 27,
  },
  activeLabel: {
    color: "#E8E1FF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  activeTitle: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "800",
    marginTop: 14,
  },
  activeAmount: {
    color: "#E8E1FF",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 8,
  },
  statusBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#E6F7ED",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 16,
  },
  statusBadgeText: {
    color: "#168447",
    fontWeight: "800",
    fontSize: 11,
  },
  activeDetails: {
    borderTopWidth: 1,
    borderTopColor: "#9881FF",
    marginTop: 17,
    paddingTop: 14,
    gap: 9,
  },
  activeDetail: {
    color: "#FFFFFF",
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#29233F",
    marginBottom: 13,
  },
  historyCard: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 15,
    marginBottom: 12,
    elevation: 2,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  planName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#29233F",
    flex: 1,
  },
  status: {
    fontSize: 11,
    fontWeight: "800",
    color: "#168447",
  },
  amount: {
    fontSize: 20,
    fontWeight: "800",
    color: "#6D4AFF",
    marginVertical: 12,
  },
  detail: {
    color: "#77728A",
    fontSize: 13,
    marginTop: 5,
  },
  messageCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    marginBottom: 15,
  },
  emptyTitle: {
    color: "#29233F",
    fontSize: 15,
    fontWeight: "700",
  },
  emptyText: {
    color: "#77728A",
    fontSize: 13,
    marginTop: 7,
    textAlign: "center",
  },
  error: {
    color: "#C0392B",
    textAlign: "center",
  },
  loader: {
    marginVertical: 25,
  },
});
