// Tipos globales de Expo (process.env.EXPO_PUBLIC_*, require de assets, etc.).
// Expo también genera expo-env.d.ts al correr `expo start`, pero ese archivo no se
// versiona; este sí, para que el tipado funcione en CI sin arrancar Expo.
/// <reference types="expo/types" />
