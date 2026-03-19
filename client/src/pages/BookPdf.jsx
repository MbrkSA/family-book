import { Document, Page, Text, View, Link, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 24, fontSize: 11 },
  block: { borderWidth: 1, borderColor: "#ddd", borderRadius: 10, padding: 10, marginBottom: 10 },
  title: { fontSize: 14, fontWeight: "bold", marginBottom: 6 },
  small: { fontSize: 10, color: "#666" },
  member: { borderWidth: 1, borderColor: "#ccc", borderRadius: 10, padding: 10 },
  name: { fontSize: 12, fontWeight: "bold" },
});

function safeLink(item) {
  // if user set link use it; else create internal path
  if (item?.props?.link && String(item.props.link).trim()) return String(item.props.link).trim();
  const person = item?.props?.person;
  if (person?.id) return `/members/${person.id}`;
  return null;
}

export default function BookPdf({ items }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Family Book</Text>

        {items.map((it) => {
          if (it.type === "text") {
            return (
              <View key={it.id} style={styles.block}>
                <Text>{it.props.text || ""}</Text>
              </View>
            );
          }

          if (it.type === "memberCard") {
            const p = it.props.person;
            if (!p) {
              return (
                <View key={it.id} style={styles.block}>
                  <Text style={styles.small}>Member card (no person selected)</Text>
                </View>
              );
            }

            const href = safeLink(it);

            const Card = (
              <View style={styles.member}>
                <Text style={styles.name}>{p.full_name}</Text>
                <Text style={styles.small}>#{p.id}</Text>
                {p.email ? <Text style={styles.small}>{p.email}</Text> : null}
              </View>
            );

            return (
              <View key={it.id} style={styles.block}>
                {href ? <Link src={href}>{Card}</Link> : Card}
              </View>
            );
          }

          if (it.type === "branch") {
            return (
              <View key={it.id} style={styles.block}>
                <Text style={styles.name}>{it.props.title || "Branch"}</Text>
                <Text style={styles.small}>Ancestor ID: {it.props.ancestorId || "-"}</Text>
                <Text style={styles.small}>
                  (Next: render full hierarchy here in PDF using /tree/:ancestorId)
                </Text>
              </View>
            );
          }

          return (
            <View key={it.id} style={styles.block}>
              <Text>Unknown block</Text>
            </View>
          );
        })}
      </Page>
    </Document>
  );
}
