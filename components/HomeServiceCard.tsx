import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { pastelForCategory } from '../theme/categoryColor';
import type { MostBookedService } from '../services/servicesApi';

// Display-only — the design reference doesn't specify an action for this
// card (unlike helper cards and perk tiles, which have explicit taps), so it
// isn't wrapped in a Pressable.
export function HomeServiceCard({ service }: { service: MostBookedService }) {
  return (
    <View style={styles.card}>
      {service.photoUrl ? (
        <Image source={{ uri: service.photoUrl }} style={styles.image} resizeMode="cover" />
      ) : (
        <View style={[styles.image, styles.imagePlaceholder]}>
          <Text style={styles.imagePlaceholderText}>Service photo</Text>
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {service.title}
        </Text>
        <View style={styles.row}>
          <View style={[styles.categoryPill, { backgroundColor: pastelForCategory(service.categoryId) }]}>
            <Text style={styles.categoryPillText} numberOfLines={1}>
              {service.categoryName}
            </Text>
          </View>
          <Text style={styles.orderCountText}>{service.orderCount} orders</Text>
        </View>
      </View>
    </View>
  );
}

const CARD_WIDTH = 192;

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: colors.box,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  image: {
    width: CARD_WIDTH,
    height: 112,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.line,
  },
  imagePlaceholder: {
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.muted,
  },
  body: {
    padding: 10,
    gap: 6,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 14.5,
    color: colors.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryPill: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: CARD_WIDTH - 100,
  },
  categoryPillText: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.line,
  },
  orderCountText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.muted,
  },
});
