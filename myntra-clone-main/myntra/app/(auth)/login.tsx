import { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import React from "react";
import { Eye, EyeOff } from "lucide-react-native";

import { useAuth } from "@/context/AuthContext";
import { useAppTheme } from "@/hooks/useAppTheme";

export default function Login() {
  const { login } = useAuth();
  const { theme } = useAppTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isloading, setisloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: theme.background,
        },
        backgroundImage: {
          width: "100%",
          height: "50%",
          position: "absolute",
          top: 0,
        },
        formContainer: {
          flex: 1,
          justifyContent: "center",
          padding: 20,
          backgroundColor: theme.surface,
          opacity: 0.96,
          marginTop: "60%",
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
        },
        title: {
          fontSize: 28,
          fontWeight: "bold",
          marginBottom: 10,
          color: theme.text,
        },
        subtitle: {
          fontSize: 16,
          color: theme.mutedText,
          marginBottom: 30,
        },
        input: {
          backgroundColor: theme.inputBackground,
          color: theme.inputText,
          padding: 15,
          borderRadius: 10,
          marginBottom: 15,
          fontSize: 16,
        },
        passwordContainer: {
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: theme.inputBackground,
          borderRadius: 10,
          marginBottom: 15,
        },
        passwordInput: {
          flex: 1,
          padding: 15,
          fontSize: 16,
          color: theme.inputText,
        },
        eyeIcon: {
          padding: 15,
        },
        button: {
          backgroundColor: theme.primary,
          padding: 15,
          borderRadius: 10,
          alignItems: "center",
          marginTop: 10,
        },
        buttonText: {
          color: theme.primaryText,
          fontSize: 16,
          fontWeight: "bold",
        },
        errorText: {
          color: theme.danger,
          marginTop: 10,
          textAlign: "center",
        },
        signupLink: {
          marginTop: 20,
          alignItems: "center",
        },
        signupText: {
          color: theme.primary,
          fontSize: 16,
        },
      }),
    [theme]
  );

  const handleLogin = async () => {
    try {
      setisloading(true);
      setError(null);
      await login(email, password);
      router.replace("/(tabs)");
    } catch (error) {
      console.error(error);
      const message = (error as any)?.message || "Login failed";
      setError(message);
    } finally {
      setisloading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={{
          uri: "https://images.unsplash.com/photo-1483985988355-763728e1935b?q=80&w=2070&auto=format&fit=crop",
        }}
        style={styles.backgroundImage}
      />
      <View style={styles.formContainer}>
        <Text style={styles.title}>Welcome to Myntra</Text>
        <Text style={styles.subtitle}>Login to continue shopping</Text>
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={theme.mutedText}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Password"
            placeholderTextColor={theme.mutedText}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowPassword(!showPassword)}
          >
            {showPassword ? (
              <EyeOff size={20} color={theme.icon} />
            ) : (
              <Eye size={20} color={theme.icon} />
            )}
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.button}
          onPress={handleLogin}
          disabled={isloading}
        >
          {isloading ? (
            <ActivityIndicator color={theme.primaryText} />
          ) : (
            <Text style={styles.buttonText}>LOGIN</Text>
          )}
        </TouchableOpacity>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <TouchableOpacity
          style={styles.signupLink}
          onPress={() => router.push("/signup")}
        >
          <Text style={styles.signupText}>Don't have an account? Sign Up</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
