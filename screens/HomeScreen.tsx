import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { AppTabParamList } from '../navigation/AppTabs';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { useAuth } from '../contexts/AuthContext';
import { useRecommendedHelpers } from '../hooks/useRecommendedHelpers';
import { useMostBookedServices } from '../hooks/useMostBookedServices';
import { usePromotions } from '../hooks/usePromotions';
import { HomeHelperCard } from '../components/HomeHelperCard';
import { HomeServiceCard } from '../components/HomeServiceCard';

type Props = BottomTabScreenProps<AppTabParamList, 'Home'>;

// The design reference has no real banner-ad content yet — its own mockup
// just shows labelled placeholder boxes ("Banner ad 350×134"), not fake
// marketing copy. Mirroring that rather than inventing ad copy; see
// WEBAPP-CHANGES-NEEDED.md for the real banner-creative endpoint this needs.
const BANNER_COUNT = 3;

function SectionHeading({ title, onSeeAll }: { title: string; onSeeAll: () => void }) {
  return (
    <View style={styles.sectionHeadingRow}>
      <Text style={styles.sectionHeadingText}>{title}</Text>
      <Pressable onPress={onSeeAll} hitSlop={8}>
        <Text style={styles.seeAllText}>See all</Text>
      </Pressable>
    </View>
  );
}

// Shown in place of a rail that failed to load or came back empty, so a
// section never silently renders as a blank strip.
function RailMessage({ text, onRetry, testID }: { text: string; onRetry?: () => void; testID?: string }) {
  return (
    <View style={styles.railMessage} testID={testID}>
      <Text style={styles.railMessageText}>{text}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8}>
          <Text style={styles.railRetryText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function HomeScreen({ navigation }: Props) {
  const { customer } = useAuth();
  const firstName = customer?.name?.split(' ')[0] ?? 'there';

  const { width } = useWindowDimensions();
  const bannerWidth = width - 32;
  const [activeBanner, setActiveBanner] = useState(0);
  const onBannerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / bannerWidth);
    setActiveBanner(index);
  };

  const helpersQuery = useRecommendedHelpers();
  const servicesQuery = useMostBookedServices();
  const promotionsQuery = usePromotions();
  const { data: helpers, isLoading: helpersLoading } = helpersQuery;
  const { data: services, isLoading: servicesLoading } = servicesQuery;
  const { data: promotions, isLoading: promotionsLoading } = promotionsQuery;

  const openHelperDetail = (helperId: string) => {
    navigation.navigate('ChillChat', { screen: 'HelperDetail', params: { helperId } });
  };

  const notReady = () => Alert.alert('Coming soon', "This isn't available yet.");

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <View style={styles.brandCircle}>
              <Image source={require('../assets/mascot.png')} style={styles.brandImage} resizeMode="contain" />
            </View>
            <View>
              <Text style={styles.wordmark}>chillmama</Text>
              <Text style={styles.greeting}>Hi {firstName}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable testID="home-bell-button" style={styles.iconButton} onPress={notReady}>
              <Bell size={18} color={colors.line} strokeWidth={2.75} />
            </Pressable>
            <Pressable testID="home-search-button" style={styles.iconButton} onPress={notReady}>
              <Search size={18} color={colors.line} strokeWidth={2.75} />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.bannerSection}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onBannerScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: 16 }}
          >
            {Array.from({ length: BANNER_COUNT }).map((_, i) => (
              <View key={i} style={[styles.bannerCard, { width: bannerWidth, marginRight: i < BANNER_COUNT - 1 ? 16 : 0 }]}>
                <Text style={styles.bannerText}>Banner ad</Text>
              </View>
            ))}
          </ScrollView>
          <View style={styles.pagerRow}>
            {Array.from({ length: BANNER_COUNT }).map((_, i) => (
              <View key={i} style={[styles.pagerDot, i === activeBanner && styles.pagerDotActive]} />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading title="Helpers near you" onSeeAll={notReady} />
          {helpersLoading ? (
            <ActivityIndicator color={colors.brand} style={styles.railLoading} />
          ) : helpersQuery.isError ? (
            <RailMessage testID="home-helpers-error" text="Couldn't load helpers." onRetry={() => helpersQuery.refetch()} />
          ) : !helpers?.length ? (
            <RailMessage testID="home-helpers-empty" text="No helpers to show yet." />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {helpers.map((helper) => (
                <HomeHelperCard key={helper.id} helper={helper} onPress={() => openHelperDetail(helper.id)} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading title="Most booked services" onSeeAll={notReady} />
          {servicesLoading ? (
            <ActivityIndicator color={colors.brand} style={styles.railLoading} />
          ) : servicesQuery.isError ? (
            <RailMessage testID="home-services-error" text="Couldn't load popular services." onRetry={() => servicesQuery.refetch()} />
          ) : !services?.length ? (
            <RailMessage testID="home-services-empty" text="No popular services yet." />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {services.map((service) => (
                <HomeServiceCard key={service.serviceId} service={service} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading title="Perks for you" onSeeAll={() => navigation.navigate('Perks')} />
          {promotionsLoading ? (
            <ActivityIndicator color={colors.brand} style={styles.railLoading} />
          ) : promotionsQuery.isError ? (
            <RailMessage testID="home-perks-error" text="Couldn't load perks." onRetry={() => promotionsQuery.refetch()} />
          ) : !promotions?.length ? (
            <RailMessage testID="home-perks-empty" text="No perks right now. Check back soon." />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {promotions.map((promo) => (
                <Pressable
                  key={promo.id}
                  testID={`home-perk-tile-${promo.id}`}
                  style={[styles.perkTile, { backgroundColor: promo.bgColor }]}
                  onPress={() => navigation.navigate('Perks')}
                />
              ))}
            </ScrollView>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  railMessage: {
    marginHorizontal: 16,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.line,
    alignItems: 'center',
    gap: 6,
  },
  railMessageText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  railRetryText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 13,
    color: colors.line,
  },
  root: {
    flex: 1,
    backgroundColor: colors.screenBg,
  },
  header: {
    backgroundColor: colors.butter,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.line,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandCircle: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandImage: {
    width: 34,
    height: 34,
  },
  wordmark: {
    fontFamily: fonts.heading,
    fontSize: 19,
    color: colors.line,
  },
  greeting: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.brandDark,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.box,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 120,
    gap: 20,
  },
  bannerSection: {
    gap: 8,
  },
  bannerCard: {
    height: 134,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.box,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.dim,
  },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  pagerDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.line,
    opacity: 0.25,
  },
  pagerDotActive: {
    width: 18,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.brandDark,
    opacity: 1,
  },
  section: {
    gap: 10,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  sectionHeadingText: {
    fontFamily: fonts.heading,
    fontSize: 20,
    color: colors.line,
  },
  seeAllText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    color: colors.brandDark,
  },
  rail: {
    gap: 12,
    paddingHorizontal: 16,
  },
  railLoading: {
    marginLeft: 18,
    alignSelf: 'flex-start',
  },
  perkTile: {
    width: 152,
    height: 102,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
});
