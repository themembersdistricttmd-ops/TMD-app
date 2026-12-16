import Link from "next/link";

export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#101010",
        color: "white",
        padding: "32px 20px",
        fontFamily: "Arial, sans-serif",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1>TMD</h1>
        <Link
          href="/admin/login"
          style={{
            color: "white",
            border: "1px solid white",
            padding: "10px 16px",
            borderRadius: "6px",
            textDecoration: "none",
          }}
        >
          Owner Login
        </Link>
      </header>

      <section
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
          padding: "60px 0",
        }}
      >
        <p style={{ color: "#aaa", letterSpacing: "4px" }}>
          PRIVATE BETA
        </p>

        <h2 style={{ fontSize: "clamp(36px, 8vw, 64px)" }}>
          Welcome to the District
        </h2>

        <p style={{ color: "#bbb", maxWidth: "550px", lineHeight: 1.7 }}>
          More Than Music. This is TMD. A home for artists, the fans
          and everybody building the culture.
        </p>
      </section>

      <footer style={{ textAlign: "center", color: "#777" }}>
        TMD — The Members District
      </footer>
    </main>
  );
}
