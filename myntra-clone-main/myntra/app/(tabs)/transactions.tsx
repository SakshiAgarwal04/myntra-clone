import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "@/context/AuthContext";
import { ChevronLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import { fetchTransactions, getReceiptUrl, TransactionRecord } from "@/utils/transactions";
import { useAppTheme } from "@/hooks/useAppTheme";

const pageSize = 10;

export default function Transactions() {
  const router = useRouter();
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<"asc" | "desc">("desc");

  const { theme } = useAppTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: theme.background,
        },
        header: {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: 20,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          backgroundColor: theme.surface,
        },
        headerTitle: {
          fontSize: 24,
          fontWeight: "700",
          color: theme.text,
        },
        list: {
          padding: 20,
        },
        card: {
          backgroundColor: theme.surface,
          borderRadius: 16,
          padding: 16,
          marginBottom: 16,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 12,
        },
        row: {
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        },
        label: {
          color: theme.mutedText,
          marginBottom: 4,
          fontSize: 12,
        },
        value: {
          color: theme.text,
          fontSize: 16,
          fontWeight: "600",
        },
        badge: {
          paddingVertical: 6,
          paddingHorizontal: 12,
          borderRadius: 999,
          backgroundColor: theme.primary,
          alignSelf: "flex-start",
          marginTop: 10,
        },
        badgeText: {
          color: theme.primaryText,
          fontWeight: "700",
          fontSize: 12,
        },
        button: {
          marginTop: 12,
          borderRadius: 12,
          backgroundColor: theme.primary,
          padding: 12,
          alignItems: "center",
        },
        buttonText: {
          color: theme.primaryText,
          fontWeight: "700",
        },
        pager: {
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 10,
        },
        pagerButton: {
          borderRadius: 999,
          paddingVertical: 8,
          paddingHorizontal: 14,
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
        },
        pagerText: {
          color: theme.text,
          fontWeight: "700",
        },
      }),
    [theme]
  );

  useEffect(() => {
    if (!user) return;

    const load = async () => {
      try {
        setLoading(true);
        const result = await fetchTransactions(user._id, page, pageSize, "createdAt", order);
        setTransactions(result.data);
        setTotal(result.total);
      } catch (error) {
        console.warn("Unable to fetch transactions", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user, page, order]);

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <ChevronLeft size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Transactions</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.list}>
          <Text style={styles.value}>Login to view your transaction history.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <ChevronLeft size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Transactions</Text>
        <TouchableOpacity
          style={styles.pagerButton}
          onPress={() => setOrder(order === "desc" ? "asc" : "desc")}
        >
          <Text style={styles.pagerText}>{order === "desc" ? "Newest" : "Oldest"}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.list}>
        {loading ? (
          <ActivityIndicator size="large" color={theme.primary} />
        ) : (
          <>
            {transactions.map((tx) => (
              <View key={tx._id} style={styles.card}>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.label}>Invoice</Text>
                    <Text style={styles.value}>{tx.invoiceId || "-"}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{tx.status.toUpperCase()}</Text>
                  </View>
                </View>

                <View style={{ marginTop: 12 }}>
                  <Text style={styles.label}>Amount</Text>
                  <Text style={styles.value}>₹{tx.amount} {tx.currency}</Text>
                </View>
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.label}>Payment Mode</Text>
                  <Text style={styles.value}>{tx.paymentMethod || "Unknown"}</Text>
                </View>
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.label}>Date</Text>
                  <Text style={styles.value}>{new Date(tx.createdAt).toLocaleString()}</Text>
                </View>

                <TouchableOpacity
                  style={styles.button}
                  onPress={() => Linking.openURL(getReceiptUrl(tx._id))}
                >
                  <Text style={styles.buttonText}>Download Receipt</Text>
                </TouchableOpacity>
              </View>
            ))}

            <View style={styles.pager}>
              <TouchableOpacity
                style={styles.pagerButton}
                disabled={page <= 1}
                onPress={() => setPage((prev) => Math.max(prev - 1, 1))}
              >
                <Text style={styles.pagerText}>Previous</Text>
              </TouchableOpacity>

              <Text style={[styles.value, { fontSize: 14 }]}>Page {page} / {Math.ceil(total / pageSize) || 1}</Text>

              <TouchableOpacity
                style={styles.pagerButton}
                disabled={page >= Math.ceil(total / pageSize)}
                onPress={() => setPage((prev) => prev + 1)}
              >
                <Text style={styles.pagerText}>Next</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, { marginTop: 12, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}
              onPress={() => setPage(1)}
            >
              <Text style={[styles.buttonText, { color: theme.text }]}>Refresh</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}
