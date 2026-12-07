import { Link } from "react-router-dom";
import { Compass, ArrowRight, Home as HomeIcon } from "lucide-react";
import { SEO } from "../components/SEO";

export default function NotFound() {
  return (
    <section
      style={{
        minHeight: "82vh",
        background: "#0b1f12",
        color: "#ffffff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "120px 24px 80px",
        textAlign: "center",
        fontFamily: '"Manrope", "Outfit", system-ui, sans-serif',
      }}
    >
      <SEO
        title="Page Not Found | Traviska"
        description="The page you are looking for could not be found. Explore curated group journeys with Traviska."
        robots="noindex, nofollow"
      />
      <div
        style={{
          maxWidth: "540px",
          width: "100%",
          background: "#112a1a",
          border: "1px solid #254730",
          borderRadius: "20px",
          padding: "40px 28px",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "#173723",
            border: "1px solid #254730",
            color: "#a8e063",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "18px",
          }}
        >
          <Compass size={26} />
        </div>
        <p
          style={{
            margin: "0 0 8px",
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "2px",
            textTransform: "uppercase",
            color: "#a8e063",
          }}
        >
          404 • Off the Trail
        </p>
        <h1
          style={{
            margin: "0 0 12px",
            fontSize: "30px",
            lineHeight: "36px",
            fontWeight: 700,
            color: "#ffffff",
          }}
        >
          This route does not exist
        </h1>
        <p
          style={{
            margin: "0 0 28px",
            fontSize: "15px",
            lineHeight: "24px",
            color: "#b8c9bc",
          }}
        >
          The page may have moved or the link may be outdated. Explore our upcoming departures or return to the homepage.
        </p>
        <div
          style={{
            display: "flex",
            gap: "12px",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Link
            to="/trips"
            className="lx-tactile-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "12px 24px",
              borderRadius: "9999px",
              background: "#a8e063",
              color: "#0b1f12",
              fontWeight: 700,
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            <span>Explore All Journeys</span>
            <ArrowRight size={16} />
          </Link>
          <Link
            to="/"
            className="lx-tactile-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "12px 24px",
              borderRadius: "9999px",
              background: "#173723",
              border: "1px solid #254730",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            <HomeIcon size={16} />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
