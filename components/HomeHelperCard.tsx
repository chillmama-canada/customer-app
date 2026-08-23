import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MapPin, Heart } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { pastelForCategory } from '../theme/categoryColor';
import type { HelperRecommendation } from '../services/helpersApi';

export function HomeHelperCard({ helper, onPress }: { helper: HelperRecommendation; onPress: () => void }) {
  return (
    <Pressable testID={`home-helper-card-${helper.id}`} style={styles.card} onPress={onPress}>
      <View style={styles.imageWrap}>
        {helper.photoUrl ? (
          <Image source={{ uri: helper.photoUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.imagePlaceholderText}>Helper photo</Text>
          </View>
        )}
        <View style={styles.ratingPill}>
          <Text style={styles.ratingPillText}>{helper.rating.toFixed(1)}★</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {helper.name}
        </Text>
        {helper.areaName ? (
          <View style={styles.row}>
            <MapPin size={11} color={colors.muted} strokeWidth={2.75} />
            <Text style={styles.areaText} numberOfLines={1}>
              {helper.areaName}
            </Text>
          </View>
        ) : null}
        <View style={[styles.servicePill, { backgroundColor: pastelForCategory(helper.serviceTitle) }]}>
          <Text style={styles.servicePillText} numberOfLines={1}>
            {helper.serviceTitle}
          </Text>
        </View>
        <View style={styles.row}>
          <Heart size={12} color={colors.brandDark} strokeWidth={2.75} />
          <Text style={styles.likesText}>{helper.likesCount}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const CARD_WIDTH = 162;

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: colors.box,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  imageWrap: {
    position: 'relative',
  },
  image: {
    width: CARD_WIDTH,
    height: 130,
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
  ratingPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.butter,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  ratingPillText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10.5,
    color: colors.line,
  },
  body: {
    padding: 10,
    gap: 5,
  },
  name: {
    fontFamily: fonts.heading,
    fontSize: 15,
    color: colors.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  areaText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11,
    color: colors.muted,
  },
  servicePill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: CARD_WIDTH - 20,
  },
  servicePillText: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.line,
  },
  likesText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 11,
    color: colors.brandDark,
  },
});
