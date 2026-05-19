import React from "react";
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from "react-native";
import useRecentlyViewed from "../hooks/useRecentlyViewed";
import { useRouter } from "expo-router";

export default function RecentlyViewed() {
  const { items } = useRecentlyViewed();
  const { width } = useWindowDimensions();
  const cardSize = Math.min(140, Math.max(110, width * 0.28));
  const router = useRouter();

  if (!items || items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recently Viewed</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.list}>
        {items.map((it: any) => (
          <TouchableOpacity key={it.productId} style={[styles.card, { width: cardSize }]} onPress={() => router.push(`/product/${it.productId}`)}>
            <Image source={{ uri: it.product?.images?.[0] || undefined }} style={[styles.image, { width: cardSize, height: cardSize }]} />
            <Text numberOfLines={1} style={styles.name}>{it.product?.name || 'Product'}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 10 },
  header: { paddingHorizontal: 16, marginBottom: 8 },
  title: { fontSize: 16, fontWeight: "bold" },
  list: { paddingLeft: 16 },
  card: { marginRight: 12, minWidth: 110 },
  image: { borderRadius: 8, backgroundColor: '#f0f0f0' },
  name: { marginTop: 6, fontSize: 13 },
});
