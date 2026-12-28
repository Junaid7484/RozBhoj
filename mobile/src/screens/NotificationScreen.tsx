import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import api from "../services/api";

type NotificationItem = {
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

const getNotificationsFromResponse = (data: any): NotificationItem[] => {
  const result =
    data?.notifications ??
    data?.data?.notifications ??
    data?.data?.records ??
    data?.records ??
    data?.data;

  return Array.isArray(result) ? result : [];
};

const getTypeIcon = (type: string) => {
  const icons: Record<string, string> = {
    attendance: "📋",
    subscription: "📅",
    payment: "💳",
    complaint: "📝",
    menu: "🍽️",
    announcement: "📢",
    system: "🔔",
  };

  return icons[type] || "🔔";
};

const formatDate = (date: string) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const NotificationScreen = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      const response = await api.get("/notifications?page=1&limit=50");

      const data = response.data;

      const items = getNotificationsFromResponse(data);

      setNotifications(items);

      const serverUnreadCount = data?.unreadCount ?? data?.data?.unreadCount;

      setUnreadCount(
        typeof serverUnreadCount === "number"
          ? serverUnreadCount
          : items.filter((item) => !item.isRead).length,
      );
    } catch (error: any) {
      console.error(
        "Notification loading error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Error",
        error.response?.data?.message ||
          "Unable to load notifications. Please try again.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadNotifications(false);
  };

  const handleMarkRead = async (notification: NotificationItem) => {
    if (notification.isRead || processingId) return;

    try {
      setProcessingId(notification._id);

      await api.patch(`/notifications/${notification._id}/read`);

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notification._id ? { ...item, isRead: true } : item,
        ),
      );

      setUnreadCount((previous) => Math.max(0, previous - 1));
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to mark notification as read.",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;

    try {
      setMarkingAll(true);

      await api.patch("/notifications/read-all");

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true,
        })),
      );

      setUnreadCount(0);

      Alert.alert("Success", "All notifications marked as read.");
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message ||
          "Unable to mark all notifications as read.",
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = (notificationId: string) => {
    Alert.alert(
      "Delete Notification",
      "Are you sure you want to delete this notification?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setProcessingId(notificationId);

              await api.delete(`/notifications/${notificationId}`);

              const deletedItem = notifications.find(
                (item) => item._id === notificationId,
              );

              setNotifications((previous) =>
                previous.filter((item) => item._id !== notificationId),
              );

              if (deletedItem && !deletedItem.isRead) {
                setUnreadCount((previous) => Math.max(0, previous - 1));
              }
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.response?.data?.message ||
                  "Unable to delete notification.",
              );
            } finally {
              setProcessingId(null);
            }
          },
        },
      ],
    );
  };

  const renderNotification = ({ item }: { item: NotificationItem }) => {
    const isProcessing = processingId === item._id;

    return (
      <View
        style={[styles.notificationCard, !item.isRead && styles.unreadCard]}
      >
        <View style={styles.cardTop}>
          <View style={styles.iconContainer}>
            <Text style={styles.typeIcon}>{getTypeIcon(item.type)}</Text>
          </View>

          <View style={styles.notificationContent}>
            <View style={styles.titleRow}>
              <Text style={styles.notificationTitle}>{item.title}</Text>

              {!item.isRead && <View style={styles.unreadDot} />}
            </View>

            <Text style={styles.notificationMessage}>{item.message}</Text>

            <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>

            <View style={styles.actionRow}>
              {!item.isRead && (
                <TouchableOpacity
                  style={styles.readButton}
                  disabled={isProcessing}
                  onPress={() => handleMarkRead(item)}
                >
                  <Text style={styles.readButtonText}>Mark as read</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.deleteButton}
                disabled={isProcessing}
                onPress={() => handleDelete(item._id)}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>

              {isProcessing && (
                <ActivityIndicator size="small" color="#6D28D9" />
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6D28D9" />
        <Text style={styles.loadingText}>Loading notifications...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadCount} unread notification
            {unreadCount !== 1 ? "s" : ""}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.markAllButton,
            (unreadCount === 0 || markingAll) && styles.disabledButton,
          ]}
          disabled={unreadCount === 0 || markingAll}
          onPress={handleMarkAllRead}
        >
          {markingAll ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.markAllText}>Mark all read</Text>
          )}
        </TouchableOpacity>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item._id}
        renderItem={renderNotification}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#6D28D9"]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🔔</Text>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyMessage}>
              Important updates from your mess will appear here.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

export default NotificationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E1B4B",
  },
  subtitle: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 5,
  },
  markAllButton: {
    backgroundColor: "#6D28D9",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  disabledButton: {
    opacity: 0.45,
  },
  markAllText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  notificationCard: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  unreadCard: {
    backgroundColor: "#F5F3FF",
    borderColor: "#C4B5FD",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  typeIcon: {
    fontSize: 21,
  },
  notificationContent: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  notificationTitle: {
    color: "#1E293B",
    fontSize: 15,
    fontWeight: "800",
    flex: 1,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#7C3AED",
    marginLeft: 8,
  },
  notificationMessage: {
    fontSize: 13,
    lineHeight: 20,
    color: "#475569",
    marginTop: 7,
  },
  dateText: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 9,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 16,
  },
  readButton: {
    paddingVertical: 5,
  },
  readButtonText: {
    color: "#6D28D9",
    fontSize: 12,
    fontWeight: "700",
  },
  deleteButton: {
    paddingVertical: 5,
  },
  deleteButtonText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 15,
  },
  emptyTitle: {
    color: "#1E293B",
    fontSize: 18,
    fontWeight: "800",
  },
  emptyMessage: {
    color: "#64748B",
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
});
