import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { ShoppingBag, Minus, Plus, Trash2 } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";
import { API_BASE } from "@/utils/api";

export default function Bag() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNarrow = width < 420;

  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const [bag, setBag] = useState<any[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchBag();
  }, [user]);

  const fetchBag = async () => {
    if (!user) {
      return;
    }

    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE}/bag/${user._id}`);
      setBag(Array.isArray(response.data) ? response.data : []);
      setErrorMessage(null);
    } catch (error: any) {
      console.log(error);
      setErrorMessage(error?.response?.data?.message || "Unable to load cart items.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateItem = async (itemId: string, payload: object) => {
    try {
      await axios.patch(`${API_BASE}/bag/${itemId}`, payload);
      await fetchBag();
    } catch (error: any) {
      console.log(error);
      setErrorMessage(error?.response?.data?.message || "Unable to update cart item.");
    }
  };

  const deleteItem = async (itemId: string) => {
    try {
      await axios.delete(`${API_BASE}/bag/${itemId}`);
      await fetchBag();
    } catch (error: any) {
      console.log(error);
      setErrorMessage(error?.response?.data?.message || "Unable to remove item.");
    }
  };

  const handleQuantityChange = (item: any, delta: number) => {
    const nextQuantity = item.quantity + delta;
    if (nextQuantity < 1) {
      return;
    }
    updateItem(item._id, { quantity: nextQuantity });
  };

  const handleMoveToSaved = (item: any) => {
    updateItem(item._id, { status: "saved" });
  };

  const handleMoveToActive = (item: any) => {
    updateItem(item._id, { status: "active" });
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Shopping Bag</Text>
        </View>
        <View style={styles.emptyState}>
          <ShoppingBag size={64} color="#ff3f6c" />
          <Text style={styles.emptyTitle}>Please login to view your bag</Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.loginButtonText}>LOGIN</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const activeItems = bag.filter((item) => item.status === "active");
  const savedItems = bag.filter((item) => item.status === "saved");

  const total = activeItems.reduce(
    (sum: number, item: any) => sum + (item.productId?.price || 0) * item.quantity,
    0
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Shopping Bag</Text>
      </View>

      {isLoading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#ff3f6c" />
        </View>
      ) : (
        <ScrollView style={styles.content}>
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Active Items</Text>
          {activeItems.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Your active bag is empty</Text>
            </View>
          ) : (
            activeItems.map((item: any) => {
              const product = item.productId || {};
              const availableStock = product.stock ?? 0;
              const isDiscontinued = product.discontinued;
              return (
                <View
                  key={item._id}
                  style={[styles.bagItem, isNarrow && styles.bagItemNarrow]}
                >
                  <Image
                    source={{ uri: product.images?.[0] }}
                    style={[
                      styles.itemImage,
                      { width: isNarrow ? "100%" : 100, height: isNarrow ? 180 : 120 },
                    ]}
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.brandName}>{product.brand}</Text>
                    <Text style={styles.itemName}>{product.name}</Text>
                    <Text style={styles.itemSize}>Size: {item.size}</Text>
                    <Text style={styles.itemPrice}>₹{product.price}</Text>
                    {isDiscontinued ? (
                      <Text style={styles.warningText}>Discontinued product</Text>
                    ) : availableStock < item.quantity ? (
                      <Text style={styles.warningText}>
                        Only {availableStock} left in stock
                      </Text>
                    ) : null}
                    <View style={styles.quantityContainer}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(item, -1)}
                      >
                        <Minus size={20} color="#3e3e3e" />
                      </TouchableOpacity>
                      <Text style={styles.quantity}>{item.quantity}</Text>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(item, 1)}
                      >
                        <Plus size={20} color="#3e3e3e" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.removeButton}
                        onPress={() => deleteItem(item._id)}
                      >
                        <Trash2 size={20} color="#ff3f6c" />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={() => handleMoveToSaved(item)}
                    >
                      <Text style={styles.secondaryButtonText}>Save for later</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          <Text style={styles.sectionTitle}>Saved for Later</Text>
          {savedItems.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No items saved for later</Text>
            </View>
          ) : (
            savedItems.map((item: any) => {
              const product = item.productId || {};
              return (
                <View
                  key={item._id}
                  style={[styles.bagItem, isNarrow && styles.bagItemNarrow]}
                >
                  <Image
                    source={{ uri: product.images?.[0] }}
                    style={[
                      styles.itemImage,
                      { width: isNarrow ? "100%" : 100, height: isNarrow ? 180 : 120 },
                    ]}
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.brandName}>{product.brand}</Text>
                    <Text style={styles.itemName}>{product.name}</Text>
                    <Text style={styles.itemSize}>Size: {item.size}</Text>
                    <Text style={styles.itemPrice}>₹{product.price}</Text>
                    <View style={styles.quantityContainerSaved}>
                      <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={() => handleMoveToActive(item)}
                      >
                        <Text style={styles.secondaryButtonText}>Move to bag</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.removeButtonSaved}
                        onPress={() => deleteItem(item._id)}
                      >
                        <Text style={styles.removeButtonText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <View style={styles.footer}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalAmount}>₹{total}</Text>
        </View>
        <TouchableOpacity
          style={[styles.checkoutButton, activeItems.length === 0 && styles.checkoutButtonDisabled]}
          onPress={() => router.push("/checkout")}
          disabled={activeItems.length === 0}
        >
          <Text style={styles.checkoutButtonText}>PLACE ORDER</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    padding: 15,
    paddingTop: 50,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#3e3e3e",
  },
  content: {
    flex: 1,
    padding: 15,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  emptyTitle: {
    fontSize: 18,
    color: "#3e3e3e",
    marginTop: 20,
    marginBottom: 20,
  },
  loginButton: {
    backgroundColor: "#ff3f6c",
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 10,
  },
  loginButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  bagItem: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
    overflow: "hidden",
  },
  bagItemNarrow: {
    flexDirection: "column",
  },
  itemImage: {
    width: 100,
    height: 120,
  },
  itemInfo: {
    flex: 1,
    padding: 15,
  },
  brandName: {
    fontSize: 14,
    color: "#666",
    marginBottom: 5,
  },
  itemName: {
    fontSize: 16,
    color: "#3e3e3e",
    marginBottom: 5,
  },
  itemSize: {
    fontSize: 14,
    color: "#666",
    marginBottom: 5,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#3e3e3e",
    marginBottom: 10,
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  quantityButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
  },
  quantity: {
    marginHorizontal: 15,
    fontSize: 16,
  },
  removeButton: {
    marginLeft: "auto",
  },
  footer: {
    padding: 15,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  totalContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  totalLabel: {
    fontSize: 16,
    color: "#3e3e3e",
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#3e3e3e",
  },
  checkoutButton: {
    backgroundColor: "#ff3f6c",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  checkoutButtonDisabled: {
    opacity: 0.6,
  },
  checkoutButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#3e3e3e",
    marginBottom: 12,
  },
  errorBox: {
    backgroundColor: "#ffe7e7",
    padding: 12,
    borderRadius: 10,
    marginBottom: 15,
  },
  errorText: {
    color: "#9f1a1a",
    fontSize: 14,
  },
  secondaryButton: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#f0f0f0",
    borderRadius: 8,
  },
  secondaryButtonText: {
    color: "#3e3e3e",
    fontSize: 14,
    fontWeight: "600",
  },
  quantityContainerSaved: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  removeButtonSaved: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#fff0f5",
    borderRadius: 8,
  },
  removeButtonText: {
    color: "#ff3f6c",
    fontWeight: "600",
  },
  warningText: {
    color: "#d60b0b",
    marginTop: 6,
  },
});
