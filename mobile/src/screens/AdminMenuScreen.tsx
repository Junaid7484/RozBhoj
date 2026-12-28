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
  code?: string;
  isActive: boolean;
};

type MealType = "breakfast" | "lunch" | "dinner";

type Menu = {
  _id: string;
  date: string;
  mealType: MealType;
  items: string[];
  description?: string;
  isPublished: boolean;
};

const MEALS: { label: string; value: MealType }[] = [
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
];

const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AdminMenuScreen() {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [selectedMessId, setSelectedMessId] = useState("");
  const [date, setDate] = useState(getToday());
  const [mealType, setMealType] = useState<MealType>("breakfast");

  const [itemsText, setItemsText] = useState("");
  const [description, setDescription] = useState("");

  const [menus, setMenus] = useState<Menu[]>([]);
  const [editingId, setEditingId] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingMenus, setLoadingMenus] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMesses();
  }, []);

  const loadMesses = async () => {
    try {
      setLoading(true);

      const response = await api.get("/messes");
      const activeMesses = (response.data?.messes || []).filter(
        (mess: Mess) => mess.isActive,
      );

      setMesses(activeMesses);

      if (activeMesses.length > 0) {
        setSelectedMessId(activeMesses[0]._id);
        await loadMenus(activeMesses[0]._id, date);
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

  const loadMenus = async (messId: string, selectedDate: string) => {
    try {
      setLoadingMenus(true);

      const response = await api.get(
        `/menus/mess/${messId}?date=${selectedDate}`,
      );

      setMenus(response.data?.menus || []);
    } catch (error: any) {
      setMenus([]);
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load menus.",
      );
    } finally {
      setLoadingMenus(false);
    }
  };

  const selectMess = async (messId: string) => {
    setSelectedMessId(messId);
    clearForm();
    await loadMenus(messId, date);
  };

  const changeDate = async (value: string) => {
    setDate(value);
    clearForm();

    if (selectedMessId && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      await loadMenus(selectedMessId, value);
    }
  };

  const clearForm = () => {
    setEditingId("");
    setItemsText("");
    setDescription("");
    setMealType("breakfast");
  };

  const startEditing = (menu: Menu) => {
    setEditingId(menu._id);
    setMealType(menu.mealType);
    setItemsText(menu.items.join(", "));
    setDescription(menu.description || "");
  };

  const saveMenu = async () => {
    if (!selectedMessId) {
      Alert.alert("Select Mess", "Please select a mess.");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      Alert.alert("Invalid Date", "Use YYYY-MM-DD format.");
      return;
    }

    const parsedDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      Alert.alert("Invalid Date", "Please enter a real calendar date.");
      return;
    }

    const items = itemsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (items.length === 0) {
      Alert.alert(
        "Menu Required",
        "Enter at least one menu item, separated by commas.",
      );
      return;
    }

    if (description.length > 500) {
      Alert.alert("Description Too Long", "Maximum 500 characters.");
      return;
    }

    const payload = {
      date,
      mealType,
      items,
      description: description.trim(),
    };

    try {
      setSaving(true);

      if (editingId) {
        await api.put(`/menus/${editingId}`, payload);
        Alert.alert("Success", "Menu updated successfully.");
      } else {
        await api.post(`/menus/mess/${selectedMessId}`, payload);
        Alert.alert(
          "Success",
          "Menu created. Publish it to make it visible to students.",
        );
      }

      clearForm();
      await loadMenus(selectedMessId, date);
    } catch (error: any) {
      Alert.alert(
        "Save Failed",
        error.response?.data?.message || "Unable to save menu.",
      );
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (menu: Menu, value: boolean) => {
    try {
      await api.patch(`/menus/${menu._id}/publish`, {
        isPublished: value,
      });

      await loadMenus(selectedMessId, date);

      Alert.alert("Success", value ? "Menu published." : "Menu unpublished.");
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to update menu status.",
      );
    }
  };

  const deleteMenu = (menu: Menu) => {
    Alert.alert(
      "Delete Menu",
      `Delete the ${menu.mealType} menu for ${menu.date}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/menus/${menu._id}`);

              if (editingId === menu._id) clearForm();

              await loadMenus(selectedMessId, date);
              Alert.alert("Success", "Menu deleted successfully.");
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.response?.data?.message || "Unable to delete menu.",
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading daily menu...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Daily Menu Management</Text>
        <Text style={styles.subtitle}>
          Create and publish daily menus for your students.
        </Text>

        {/* Mess selection */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Mess</Text>

          {messes.length === 0 ? (
            <Text style={styles.emptyText}>No active mess found.</Text>
          ) : (
            messes.map((mess) => (
              <TouchableOpacity
                key={mess._id}
                style={[
                  styles.messOption,
                  selectedMessId === mess._id && styles.selectedMess,
                ]}
                onPress={() => selectMess(mess._id)}
              >
                <Text
                  style={[
                    styles.messName,
                    selectedMessId === mess._id && styles.selectedText,
                  ]}
                >
                  {mess.name}
                </Text>
                <Text
                  style={[
                    styles.messCode,
                    selectedMessId === mess._id && styles.selectedText,
                  ]}
                >
                  {selectedMessId === mess._id ? "Selected" : mess.code || ""}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Date */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Menu Date</Text>
          <TextInput
            style={styles.input}
            value={date}
            onChangeText={changeDate}
            placeholder="YYYY-MM-DD"
            maxLength={10}
          />
          <Text style={styles.helperText}>
            Enter date in YYYY-MM-DD format. Example: 2026-12-28
          </Text>
        </View>

        {/* Create/Edit form */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {editingId ? "Edit Menu" : "Create New Menu"}
          </Text>

          <Text style={styles.label}>Select Meal</Text>

          <View style={styles.mealRow}>
            {MEALS.map((meal) => (
              <TouchableOpacity
                key={meal.value}
                style={[
                  styles.mealButton,
                  mealType === meal.value && styles.selectedMealButton,
                ]}
                onPress={() => setMealType(meal.value)}
              >
                <Text
                  style={[
                    styles.mealText,
                    mealType === meal.value && styles.selectedText,
                  ]}
                >
                  {meal.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Menu Items</Text>
          <TextInput
            style={[styles.input, styles.multilineInput]}
            value={itemsText}
            onChangeText={setItemsText}
            placeholder="Rice, Dal, Roti, Sabzi"
            multiline
            textAlignVertical="top"
          />

          <Text style={styles.helperText}>
            Separate each item with a comma.
          </Text>

          <Text style={styles.label}>Description (Optional)</Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            value={description}
            onChangeText={setDescription}
            placeholder="Add any special instructions..."
            multiline
            maxLength={500}
          />

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.disabledButton]}
            onPress={saveMenu}
            disabled={saving || !selectedMessId}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>
                {editingId ? "Update Menu" : "Create Menu"}
              </Text>
            )}
          </TouchableOpacity>

          {editingId ? (
            <TouchableOpacity style={styles.cancelButton} onPress={clearForm}>
              <Text style={styles.cancelText}>Cancel Editing</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Existing menus */}
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Menus for {date}</Text>

          <TouchableOpacity
            onPress={() => loadMenus(selectedMessId, date)}
            disabled={!selectedMessId || loadingMenus}
          >
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {loadingMenus ? (
          <ActivityIndicator
            size="large"
            color="#6D4AFF"
            style={{ marginTop: 20 }}
          />
        ) : menus.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No menus created for this date.
            </Text>
          </View>
        ) : (
          menus.map((menu) => (
            <View key={menu._id} style={styles.menuCard}>
              <View style={styles.menuHeader}>
                <Text style={styles.menuTitle}>
                  {MEALS.find((m) => m.value === menu.mealType)?.label}
                </Text>

                <View
                  style={[
                    styles.statusBadge,
                    menu.isPublished
                      ? styles.publishedBadge
                      : styles.draftBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      menu.isPublished
                        ? styles.publishedText
                        : styles.draftText,
                    ]}
                  >
                    {menu.isPublished ? "Published" : "Draft"}
                  </Text>
                </View>
              </View>

              {menu.items.map((item, index) => (
                <Text key={`${menu._id}-${index}`} style={styles.menuItem}>
                  • {item}
                </Text>
              ))}

              {menu.description ? (
                <Text style={styles.menuDescription}>{menu.description}</Text>
              ) : null}

              <View style={styles.publishRow}>
                <Text style={styles.publishLabel}>Publish to students</Text>
                <Switch
                  value={menu.isPublished}
                  onValueChange={(value) => togglePublish(menu, value)}
                  trackColor={{
                    false: "#D8D5E2",
                    true: "#B7A8FF",
                  }}
                  thumbColor={menu.isPublished ? "#6D4AFF" : "#F4F3F8"}
                />
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => startEditing(menu)}
                >
                  <Text style={styles.editText}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => deleteMenu(menu)}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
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
    paddingBottom: 45,
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F7FF",
  },
  loadingText: {
    color: "#77758A",
    marginTop: 12,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: "#201D35",
  },
  subtitle: {
    fontSize: 13,
    color: "#858194",
    marginTop: 7,
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#302D43",
    marginBottom: 13,
  },
  messOption: {
    padding: 13,
    borderWidth: 1,
    borderColor: "#EAE7F1",
    borderRadius: 11,
    marginBottom: 9,
  },
  selectedMess: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  messName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#302D43",
  },
  messCode: {
    fontSize: 11,
    color: "#858194",
    marginTop: 4,
  },
  selectedText: {
    color: "#FFFFFF",
  },
  input: {
    backgroundColor: "#F8F7FF",
    borderWidth: 1,
    borderColor: "#E8E4F2",
    borderRadius: 10,
    padding: 13,
    color: "#302D43",
    fontSize: 14,
  },
  helperText: {
    color: "#858194",
    fontSize: 11,
    marginTop: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#555166",
    marginTop: 14,
    marginBottom: 8,
  },
  mealRow: {
    flexDirection: "row",
    gap: 7,
  },
  mealButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8E4F2",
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
  multilineInput: {
    minHeight: 90,
  },
  descriptionInput: {
    minHeight: 65,
    textAlignVertical: "top",
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  cancelButton: {
    alignItems: "center",
    padding: 12,
    marginTop: 8,
  },
  cancelText: {
    color: "#6D4AFF",
    fontWeight: "700",
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  refreshText: {
    color: "#6D4AFF",
    fontWeight: "700",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 14,
  },
  emptyText: {
    color: "#858194",
    textAlign: "center",
  },
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 17,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },
  menuHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  menuTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#302D43",
    textTransform: "capitalize",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  publishedBadge: {
    backgroundColor: "#E5F8EC",
  },
  draftBadge: {
    backgroundColor: "#FFF2D9",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  publishedText: {
    color: "#168344",
  },
  draftText: {
    color: "#A56A00",
  },
  menuItem: {
    fontSize: 14,
    color: "#555166",
    marginBottom: 7,
  },
  menuDescription: {
    color: "#858194",
    fontSize: 12,
    marginTop: 7,
  },
  publishRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F0EEF5",
    marginTop: 13,
    paddingTop: 12,
  },
  publishLabel: {
    color: "#555166",
    fontSize: 13,
    fontWeight: "600",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  editButton: {
    flex: 1,
    backgroundColor: "#F1EDFF",
    padding: 11,
    borderRadius: 9,
    alignItems: "center",
  },
  editText: {
    color: "#6D4AFF",
    fontWeight: "700",
  },
  deleteButton: {
    flex: 1,
    backgroundColor: "#FFF0F0",
    padding: 11,
    borderRadius: 9,
    alignItems: "center",
  },
  deleteText: {
    color: "#D93636",
    fontWeight: "700",
  },
});
