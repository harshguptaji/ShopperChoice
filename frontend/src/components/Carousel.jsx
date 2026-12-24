import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  fetchActiveBanners,
  selectBannerState,
} from "../features/banners/bannerSlice";
import "../styling/Carousel.css";

// Extra loading styles are scoped here so the original Carousel.css still works.
const loadingStyles = `
  .carousel.sc-hero { background: #302e28; color: white; }
  .sc-hero .carousel-slide, .sc-hero .sc-placeholder {
    background: radial-gradient(ellipse at 86% 25%, #b49a76, transparent 50%),
      radial-gradient(ellipse at 65% 90%, #716e52, transparent 58%), #302e28;
  }
  .sc-hero .sc-placeholder, .sc-hero .sc-blur, .sc-hero .sc-shine {
    position: absolute; inset: 0; pointer-events: none;
  }
  .sc-hero .sc-blur {
    width: 100%; height: 100%; object-fit: cover; filter: blur(15px); transform: scale(1.1);
  }
  .sc-hero .sc-shine {
    background: linear-gradient(105deg, transparent 25%, #ffffff16 48%, transparent 72%);
    animation: sc-banner-shine 1.8s ease-in-out infinite;
  }
  @keyframes sc-banner-shine { from { transform:translateX(-100%) } to { transform:translateX(100%) } }
  .sc-hero .carousel-image { position: relative; opacity: 0; transition: opacity .42s ease, transform 5s ease; }
  .sc-hero .carousel-image.sc-ready { opacity: 1; }
  .sc-hero .sc-skeleton { animation: none; }
  .sc-hero .sc-skeleton i { display:block; height:clamp(26px,4vw,55px); width:70%; border-radius:10px; background:#ffffff30; margin:0 0 12px; }
  .sc-hero .sc-skeleton i:nth-child(2) { width:88%; }
  .sc-hero .sc-skeleton i:nth-child(3) { height:14px; width:80%; margin:24px 0; }
  .sc-hero .sc-skeleton i:nth-child(4) { height:44px; width:135px; border-radius:32px; }
  .sc-hero .sc-skeleton small { display:block; margin-top:14px; font-size:14px; color:#fff; }
  .sc-hero .sc-pause {
    position:absolute; z-index:3; bottom:10px; right:14px; width:38px; height:38px;
    display:grid; place-items:center; border-radius:50%; border:1px solid #ffffff85;
    color:white; background:#0006; cursor:pointer;
  }
  .sc-hero .carousel-content { overflow-wrap:anywhere; }
  .sc-hero .carousel-content p { white-space:pre-line; }
  .sc-hero .carousel-content button { max-width:100%; overflow-wrap:anywhere; }
  .sc-hero .carousel-dots { max-width:58%; overflow-x:auto; }
  .sc-hero .carousel-dot { flex-shrink:0; }
  .sc-hero button:focus-visible { outline:3px solid white; outline-offset:2px; }
  @media (prefers-reduced-motion: reduce) {
    .sc-hero .sc-shine { animation:none; display:none; }
    .sc-hero .carousel-image { transition:none; }
  }
`;

function LoadingBanner() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 3500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      className="sc-placeholder"
      role="status"
      aria-label="Loading collections">
      <div className="sc-shine" />
      <div className="carousel-content sc-skeleton">
        <i />
        <i />
        <i />
        <i />
        {slow && <small>Still loading the latest collections…</small>}
      </div>
    </div>
  );
}

// Only request a tiny preview if the main Cloudinary image is taking time.
function previewUrl(url) {
  if (
    typeof url !== "string" ||
    !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/v\d+\//.test(url)
  )
    return "";
  return url.replace("/image/upload/", "/image/upload/w_64,q_30/");
}

function BannerImage({ url, first, eager }) {
  const [status, setStatus] = useState("loading");
  const [preview, setPreview] = useState(false);
  const tiny = previewUrl(url);
  useEffect(() => {
    if (!tiny || !eager || status !== "loading") return;
    const timer = window.setTimeout(() => setPreview(true), 400);
    return () => window.clearTimeout(timer);
  }, [tiny, eager, status]);

  return (
    <>
      {preview && status !== "failed" && (
        <img
          className="sc-blur"
          src={tiny}
          alt=""
          aria-hidden="true"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      {status === "loading" && eager && <div className="sc-shine" />}
      {status !== "failed" && (
        <img
          className={"carousel-image" + (status === "ready" ? " sc-ready" : "")}
          src={url}
          alt=""
          loading={eager ? "eager" : "lazy"}
          fetchPriority={first ? "high" : "auto"}
          decoding="async"
          onTransitionEnd={(event) => {
            if (event.propertyName === "opacity") setPreview(false);
          }}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("failed")}
        />
      )}
    </>
  );
}

function Carousel() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items: slides, status } = useSelector(selectBannerState);
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches),
  );
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const task = useRef(null);
  const count = slides.length;
  const current = Math.max(
    0,
    slides.findIndex((slide) => slide._id === selected),
  );

  useEffect(() => {
    function refresh() {
      task.current?.abort();
      task.current = dispatch(fetchActiveBanners());
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      task.current?.abort();
    };
  }, [dispatch]);

  useEffect(() => {
    if (count < 2 || paused || hover || focused) return;
    const timer = window.setTimeout(() => {
      setSelected(slides[(current + 1) % count]._id);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [count, current, slides, paused, hover, focused]);

  function openLink(value) {
    const link = typeof value === "string" ? value.trim() : "";
    if (/^\/(?![/\\])/.test(link) && !/[\s\\]/.test(link)) {
      navigate(link);
    } else if (/^https:\/\/[^/\s\\]/i.test(link) && !/[\s\\]/.test(link)) {
      window.location.assign(link);
    } else {
      navigate("/products");
    }
  }

  const waiting = status === "idle" || status === "loading";
  return (
    <section
      className="carousel sc-hero"
      aria-label="Featured collection"
      aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}>
      <style>{loadingStyles}</style>
      {!count &&
        (waiting ? (
          <LoadingBanner />
        ) : (
          <div className="carousel-content">
            <h2>Explore our products</h2>
            <p role="status">
              {status === "failed"
                ? "We couldn’t load the featured collections."
                : "Browse the full collection."}
            </p>
            <button type="button" onClick={() => navigate("/products")}>
              Shop now
            </button>
            {status === "failed" && (
              <button
                type="button"
                style={{ marginInlineStart: 10 }}
                onClick={() => {
                  task.current = dispatch(fetchActiveBanners());
                }}>
                Retry
              </button>
            )}
          </div>
        ))}
      {count > 0 && (
        <div
          className="carousel-track"
          style={{ transform: `translateX(-${current * 100}%)` }}>
          {slides.map((slide, index) => (
            <article
              className="carousel-slide"
              key={slide._id}
              aria-hidden={index !== current}
              inert={index !== current}>
              <BannerImage
                key={slide.image}
                url={slide.image}
                first={index === current}
                eager={index === current || index === (current + 1) % count}
              />
              <div className="carousel-overlay" />
              <div className="carousel-content">
                <h2>{slide.title}</h2>
                <p>{slide.description}</p>
                <button
                  type="button"
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onClick={() => openLink(slide.buttonLink)}>
                  {slide.buttonText}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {count > 1 && (
        <>
          <button
            type="button"
            className="carousel-arrow carousel-arrow-left"
            onClick={() =>
              setSelected(slides[(current + count - 1) % count]._id)
            }
            aria-label="Previous slide">
            <ChevronLeft size={28} />
          </button>
          <button
            type="button"
            className="carousel-arrow carousel-arrow-right"
            onClick={() => setSelected(slides[(current + 1) % count]._id)}
            aria-label="Next slide">
            <ChevronRight size={28} />
          </button>
          <div className="carousel-dots">
            {slides.map((slide, index) => (
              <button
                type="button"
                key={slide._id}
                className={`carousel-dot ${index === current ? "active" : ""}`}
                onClick={() => setSelected(slide._id)}
                aria-current={index === current ? "true" : undefined}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
          <button
            type="button"
            className="sc-pause"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </>
      )}
    </section>
  );
}

export default Carousel;
