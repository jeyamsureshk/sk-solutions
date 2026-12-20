import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  TouchableOpacity,
  Pressable,
  Text,
  View,
  Modal,
  TextInput,
  StyleSheet,
  Alert,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import {
  BarChart3,
  Plus,
  FileText,
  User,
  Mail,
  Timer,
  BookOpen,
  Lock,
  ScanLine,
  MessageSquare,
  ClipboardList, // ✨ New
  CalendarPlus,  // ✨ New
  TrendingUp,    // ✨ New
  AlertTriangle,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTotalUnreadCount } from '@/hooks/useTotalUnreadCount';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// --- Animated Circular Tab Button with Water Drop Effect & Label ---
interface WaterDropTabButtonProps {
  label: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  children: React.ReactNode;
}

function WaterDropTabButton({
  label,
  isFocused,
  onPress,
  onLongPress,
  children,
}: WaterDropTabButtonProps) {
  const dropY = useRef(new Animated.Value(-38)).current;
  const dropOpacity = useRef(new Animated.Value(0)).current;
  const dropScale = useRef(new Animated.Value(0.6)).current;

  const squashX = useRef(new Animated.Value(1)).current;
  const squashY = useRef(new Animated.Value(1)).current;

  const rippleScale = useRef(new Animated.Value(0.85)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  const playWaterDrop = useCallback(() => {
    animRef.current?.stop();

    dropY.setValue(-38);
    dropOpacity.setValue(1);
    dropScale.setValue(0.65);
    squashX.setValue(1);
    squashY.setValue(1);
    rippleScale.setValue(0.85);
    rippleOpacity.setValue(0);

    animRef.current = Animated.sequence([
      // 1. Water droplet falls from above into the circle
      Animated.parallel([
        Animated.timing(dropY, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(dropScale, {
          toValue: 1.15,
          duration: 220,
          useNativeDriver: true,
        }),
      ]),
      // 2. Impact: hide droplet, squash-bounce circle, expand ripple ring
      Animated.parallel([
        Animated.timing(dropOpacity, {
          toValue: 0,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.parallel([
            Animated.timing(squashX, {
              toValue: 1.24,
              duration: 85,
              useNativeDriver: true,
            }),
            Animated.timing(squashY, {
              toValue: 0.78,
              duration: 85,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.spring(squashX, {
              toValue: 1,
              friction: 3.5,
              tension: 120,
              useNativeDriver: true,
            }),
            Animated.spring(squashY, {
              toValue: 1,
              friction: 3.5,
              tension: 120,
              useNativeDriver: true,
            }),
          ]),
        ]),
        Animated.sequence([
          Animated.timing(rippleOpacity, {
            toValue: 0.75,
            duration: 30,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(rippleScale, {
              toValue: 1.7,
              duration: 380,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(rippleOpacity, {
              toValue: 0,
              duration: 380,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
    ]);

    animRef.current.start();
  }, [dropY, dropOpacity, dropScale, squashX, squashY, rippleScale, rippleOpacity]);

  const handlePress = () => {
    playWaterDrop();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress}
      style={styles.tabPressable}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
    >
      <View style={styles.circleWrapper}>
        {/* Falling Water Droplet */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.waterDrop,
            {
              opacity: dropOpacity,
              transform: [
                { translateY: dropY },
                { scale: dropScale },
                { rotate: '-45deg' },
              ],
            },
          ]}
        />

        {/* Expanding Water Ripple Ring */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.rippleRing,
            {
              opacity: rippleOpacity,
              transform: [{ scale: rippleScale }],
            },
          ]}
        />

        {/* Circular Icon Background */}
        <Animated.View
          style={[
            styles.circleIcon,
            isFocused && styles.circleIconActive,
            {
              transform: [{ scaleX: squashX }, { scaleY: squashY }],
            },
          ]}
        >
          {children}
        </Animated.View>
      </View>

      {/* Tab Label */}
      <Text
        style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// --- Custom Transparent Tab Bar ---
function WaterDropTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.customTabBar,
        {
          bottom: insets.bottom > 0 ? insets.bottom + 6 : 7,
        },
      ]}
    >
      {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

        const label =
          options.tabBarLabel !== undefined
            ? options.tabBarLabel
            : options.title !== undefined
            ? options.title
            : route.name;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        const color = isFocused ? '#ffffff' : '#6b7280';

        return (
          <WaterDropTabButton
            key={route.key}
            label={typeof label === 'string' ? label : route.name}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={onLongPress}
          >
            {options.tabBarIcon
              ? options.tabBarIcon({ focused: isFocused, color, size: 22 })
              : null}
          </WaterDropTabButton>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  // This hook now provides REAL-TIME updates to totalUnread
  const { totalUnread } = useTotalUnreadCount(userId || undefined);

  // Password Modal State
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [inputPassword, setInputPassword] = useState('');

  useEffect(() => {
    const getUserId = async () => {
      try {
        const id = await AsyncStorage.getItem('userId');
        setUserId(id);
      } catch (error) {
        console.error('Error retrieving userId:', error);
      }
    };
    getUserId();
  }, []);

  const handlePasswordSubmit = () => {
    if (inputPassword === '787374') {
      setPasswordVisible(false);
      setInputPassword('');
      router.push('/study-materials/add');
    } else {
      Alert.alert('Access Denied', 'Incorrect password. Please try again.');
      setInputPassword('');
    }
  };

  return (
    <>
      <Tabs
        tabBar={(props) => <WaterDropTabBar {...props} />}
        screenOptions={{
          headerShown: true,
          headerBackground: () => (
            <LinearGradient
              colors={['#2563eb', '#1e40af']}
              style={{
                flex: 1,
                borderBottomLeftRadius: 20,
                borderBottomRightRadius: 20,
                overflow: 'hidden',
              }}
            />
          ),
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Dashboard',
            tabBarLabel: 'Dashboard',
            tabBarIcon: ({ size, color }) => <BarChart3 size={size} color={color} />,
            headerRight: () => (
              <View style={{ flexDirection: 'row', marginRight: 16 }}>
                <TouchableOpacity onPress={() => router.push('/study-materials')} style={styles.headerBtn}>
                  <BookOpen size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>References</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.push('/scanner')} style={styles.headerBtn}>
                  {/* Replaced BookOpen with ScanLine */}
                  <ScanLine size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Scanner</Text>
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="add-production"
          options={{
            title: 'Add Record',
            tabBarLabel: 'Add Record',
            tabBarIcon: ({ size, color }) => <Plus size={size} color={color} />,
            headerRight: () => (
              <View style={{ flexDirection: 'row', marginRight: 16 }}>
                <TouchableOpacity onPress={() => router.push('/ProductionPlan')} style={styles.headerBtn}>
                  <ClipboardList size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Plan</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/add-production-day')} style={styles.headerBtn}>
                  <CalendarPlus size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Day</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/cycle-time')} style={styles.headerBtn}>
                  <Timer size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Cycle Time</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/add-yield')} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <AlertTriangle size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Defects</Text>
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="records"
          options={{
            title: 'Production Records',
            tabBarLabel: 'Records',
            tabBarIcon: ({ size, color }) => <FileText size={size} color={color} />,
            headerRight: () => (
              <View style={{ flexDirection: 'row', marginRight: 16 }}>
                <TouchableOpacity onPress={() => router.push('/MasterItems')} style={styles.headerBtn}>
                  <Text style={styles.headerBtnText}>Master </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/cycletimerecords')} style={styles.headerBtn}>
                  <Timer size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Cycle Time </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/yield')} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <AlertTriangle size={20} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.headerBtnText}>Defects </Text>
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        {/* --- NEW MESSAGES TAB --- */}
        <Tabs.Screen
          name="messages"
          options={{
            title: 'Messages',
            tabBarLabel: 'Messages',
            tabBarIcon: ({ size, color }) => (
              <View>
                <Mail size={size} color={color} />
                {totalUnread > 0 && (
                  <View style={[styles.badge, { top: -6, right: -10 }]}>
                    <Text style={styles.badgeText}>
                      {totalUnread > 99 ? '99+' : totalUnread.toString()}
                    </Text>
                  </View>
                )}
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarLabel: 'Profile',
            tabBarIcon: ({ size, color }) => <User size={size} color={color} />,
            // Removed headerRight from here since the messages are now a dedicated tab
          }}
        />
      </Tabs>

      {/* Admin Password Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={passwordVisible}
        onRequestClose={() => setPasswordVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Lock size={30} color="#2563eb" style={{ marginBottom: 10 }} />
            <Text style={styles.modalTitle}>Admin Access</Text>
            <Text style={styles.modalSubtitle}>Enter password to add materials </Text>

            <TextInput
              style={styles.input}
              placeholder="Enter Password"
              secureTextEntry
              keyboardType="numeric"
              value={inputPassword}
              onChangeText={setInputPassword}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={() => {
                  setPasswordVisible(false);
                  setInputPassword('');
                }}
              >
                <Text style={{ color: '#6b7280' }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btn, styles.btnConfirm]}
                onPress={handlePasswordSubmit}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Verify</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerBtn: { flexDirection: 'row', alignItems: 'center', marginRight: 12 },
  headerBtnText: { color: '#ffffff', fontSize: 16 },
  customTabBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 112,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: 'transparent',
    paddingBottom: 4,
  },
  tabPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  circleWrapper: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  waterDrop: {
    position: 'absolute',
    width: 14,
    height: 14,
    backgroundColor: '#3b82f6',
    borderTopLeftRadius: 7,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    borderTopRightRadius: 0,
    zIndex: 10,
  },
  rippleRing: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2.5,
    borderColor: '#3b82f6',
  },
  circleIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.14,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  circleIconActive: {
    backgroundColor: '#2563eb',
  },
  tabLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
    textAlign: 'center',
  },
  tabLabelActive: {
    color: '#2563eb',
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 25,
    alignItems: 'center',
    elevation: 5,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1f2937' },
  modalSubtitle: { fontSize: 14, color: '#6b7280', marginVertical: 10 },
  input: {
    width: '100%',
    height: 45,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 10,
    marginVertical: 15,
    textAlign: 'center',
    fontSize: 18,
  },
  modalButtons: { flexDirection: 'row', width: '100%', justifyContent: 'space-between' },
  btn: { flex: 0.45, height: 45, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  btnCancel: { backgroundColor: '#f3f4f6' },
  btnConfirm: { backgroundColor: '#2563eb' },
});
