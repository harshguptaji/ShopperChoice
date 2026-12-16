
// import Footer from "../components/Footer";
// import Navbar from "../components/Navbar";
// import NavbarCategory from "../components/NavbarCategory";
import ProductDetails from "../components/ProductDetails";
import ProductReview from "../components/ProductReview";
import RelatedProducts from "../components/RelatedProduct";
// import Topnavbar from "../components/Topnavbar";
import storeData from "../DATA/ProductData.json";


export default function SinglrProduct() {
  const product =
    storeData.products.find(
      (item) => item.id === storeData.currentProductId,
    ) ?? storeData.products[0];

  if (!product) {
    return <p className="product-page-empty">Product not found.</p>;
  }

  return (
    <main>
      {/* <Topnavbar/>
      <NavbarCategory/>
      <Navbar/> */}

      <div className="page-width">
        <ProductDetails product={product} />
        <ProductReview product={product} />
        <RelatedProducts product={product} catalog={storeData.catalog} />
      </div>
      {/* <Footer/> */}
    </main>
  );
}