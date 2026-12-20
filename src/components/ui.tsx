import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';

import { useStore } from '@/store';
import { font, radius, size, space, touch } from '@/theme';

export function T({
  children,
  style,
  variant = 'body',
  muted,
  numberOfLines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  variant?: 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption';
  muted?: boolean;
  numberOfLines?: number;
}) {
  const { c } = useStore();
  const heavy = variant === 'display' || variant === 'h1';
  const semi = variant === 'h2' || variant === 'h3';
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          color: muted ? c.muted : c.text,
          fontSize: size[variant],
          fontFamily: heavy ? font.bold : semi ? font.semibold : font.regular,
          lineHeight: Math.round(size[variant] * (heavy ? 1.15 : 1.45)),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
  accessibilityHint,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const { c } = useStore();
  const filled = kind === 'primary';
  const tint = kind === 'danger' ? c.danger : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: filled ? tint : 'transparent',
          borderColor: tint,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={filled ? c.onPrimary : tint} />
      ) : (
        <Text style={{ color: filled ? c.onPrimary : tint, fontFamily: font.semibold, fontSize: size.body }}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useStore();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function Field({ label, hint, error, ...props }: TextInputProps & { label: string; hint?: string; error?: string }) {
  const { c } = useStore();
  return (
    <View style={{ marginBottom: space.m, flexGrow: 1 }}>
      <T variant="small" muted style={{ marginBottom: space.xs }}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...props}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.surface, borderColor: error ? c.danger : c.border },
          props.multiline ? { minHeight: 88, textAlignVertical: 'top', paddingTop: 12 } : null,
          props.style,
        ]}
      />
      {error ? (
        <T variant="caption" style={{ color: c.danger, marginTop: space.xs }}>
          {error}
        </T>
      ) : hint ? (
        <T variant="caption" muted style={{ marginTop: space.xs }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function Segmented<V extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
  label: string;
}) {
  const { c } = useStore();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.seg, { backgroundColor: c.surface, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, on && { backgroundColor: c.primary }]}
          >
            <Text style={{ color: on ? c.onPrimary : c.text, fontFamily: font.semibold, fontSize: size.small }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  const { c } = useStore();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyArt, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={[styles.emptyLine, { backgroundColor: c.primary, width: '55%' }]} />
        <View style={[styles.emptyLine, { backgroundColor: c.border, width: '80%' }]} />
        <View style={[styles.emptyLine, { backgroundColor: c.border, width: '70%' }]} />
        <View style={[styles.emptyLine, { backgroundColor: c.accent, width: '35%', alignSelf: 'flex-end' }]} />
      </View>
      <T variant="h2" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T muted style={{ textAlign: 'center', marginTop: space.s, marginBottom: space.l, maxWidth: 320 }}>
        {text}
      </T>
      {action}
    </View>
  );
}

export function Loading() {
  const { c } = useStore();
  return (
    <View style={{ padding: space.m, gap: space.m }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.card, { height: 84, backgroundColor: c.surface, borderColor: c.border }]} />
      ))}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap: space.s, alignItems: 'center' }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: touch.button,
    paddingHorizontal: space.l,
    borderRadius: radius.button,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: radius.card, borderWidth: 1, padding: space.m },
  input: {
    minHeight: touch.min,
    borderWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: 12,
    fontSize: size.body,
    fontFamily: font.regular,
  },
  seg: { flexDirection: 'row', borderRadius: radius.button, borderWidth: 1, padding: 3, gap: 3 },
  segItem: { flex: 1, minHeight: 42, borderRadius: radius.button - 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  empty: { alignItems: 'center', padding: space.xl, paddingTop: space.xxl },
  emptyArt: { width: 140, height: 170, borderRadius: radius.card, borderWidth: 1, padding: 18, gap: 12, marginBottom: space.l },
  emptyLine: { height: 10, borderRadius: 5 },
});
