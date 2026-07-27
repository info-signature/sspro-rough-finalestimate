import React, { useEffect, useState } from 'react';

/**
 * Main application component for the SSPRO Rough Estimate calculator.
 *
 * The app displays a form allowing a salesperson to choose an area,
 * category and unit, enter a measurement and toggle between Spanish
 * and English. Once submitted, a summary card is shown with the
 * selected options, included items and a calculated price range.
 */
function App() {
  // Loaded data from our JSON file
  const [data, setData] = useState(null);
  if (data) {
  console.log("DATA:", data);
  console.log("AREAS:", data.areas); 
  } // Current language ('es' or 'en')
  const [language, setLanguage] = useState('es');
  // Index of the selected area in the data. null when none selected.
  const [selectedArea, setSelectedArea] = useState(null);
  // Index of the selected category within the selected area. null when none selected.
  const [selectedCategory, setSelectedCategory] = useState(null);
  const isHomeRemodeling =
  data &&
  selectedArea !== null &&
  data.areas[selectedArea]?.nombre?.en === "Home Remodeling";
  const isFlooring =
  data &&
  selectedArea !== null &&
  data.areas[selectedArea]?.nombre?.en === "Flooring";
  // The measurement entered by the user
  const [measurement, setMeasurement] = useState('');
  // Unit chosen by the user from the unit dropdown
  const [unit, setUnit] = useState('ft²');
  const [remodelLevel, setRemodelLevel] = useState('basic');
  // Computed result object; null when no result yet
  const [result, setResult] = useState(null);
  // Optional custom pricing and discount inputs
  const [customMinPrice, setCustomMinPrice] = useState('');
  const [customMaxPrice, setCustomMaxPrice] = useState('');
  const [pricingType, setPricingType] = useState("retail");
  const [floorPricing, setFloorPricing] = useState("retail");
  const [floorQuality, setFloorQuality] = useState("base");

  // When the user selects a new area or category, prepopulate the
  // custom minimum and maximum prices with the defaults from the JSON.
  // For categories that have multiple unit pricing (e.g., Drywall), pick
  // the pricing that matches the currently selected unit (or the first
  // defined unit as a fallback).
  useEffect(() => {
    if (data && selectedArea !== null && selectedCategory !== null) {
      const areaObj = data.areas[selectedArea];
      const catObj = areaObj.categorias[selectedCategory];
      // Keep the current unit valid for the selected category
      if (catObj.unidades) {
        const allowedUnits = catObj.unidades.map((u) => u.nombre);
        if (!allowedUnits.includes(unit)) {
          setUnit(allowedUnits[0]);
          return;
        }
      } else if (catObj.unidad && catObj.unidad !== 'Appliances' && unit !== catObj.unidad) {
        setUnit(catObj.unidad);
        return;
      }
      // If this category defines multiple unit price ranges, choose the one matching the current unit
      if (catObj.unidades) {
  // Find an entry that matches the currently selected unit, defaulting to the first entry
  const unitEntry = catObj.unidades.find((u) => u.nombre === unit) || catObj.unidades[0];

  if (unitEntry) {
    setCustomMinPrice(unitEntry.precio_min);
    setCustomMaxPrice(unitEntry.precio_max);
  }

} else if (isFlooring) {

  if (catObj.modo === "simple") {

    const priceData =
      floorPricing === "gc"
        ? catObj.precios.gc
        : catObj.precios.retail;

    setCustomMinPrice(priceData.precio_min);
    setCustomMaxPrice(priceData.precio_max);

  } else if (catObj.modo === "quality") {

    const qualityData = catObj.niveles[floorQuality];

    if (qualityData) {

      const priceData =
        floorPricing === "gc"
          ? qualityData.gc
          : qualityData.retail;

      setCustomMinPrice(priceData.precio_min);
      setCustomMaxPrice(priceData.precio_max);

    }

  }

} else if (catObj.niveles) {

  const nivel = catObj.niveles[remodelLevel];

  setCustomMinPrice(nivel.precio_min);
  setCustomMaxPrice(nivel.precio_max);

} else {

  setCustomMinPrice(catObj.precio_min);
  setCustomMaxPrice(catObj.precio_max);

}
    }
    // We intentionally depend on unit here so that changing the unit updates the custom price values
  }, [
  selectedArea,
  selectedCategory,
  data,
  unit,
  remodelLevel,
  floorPricing,
  floorQuality
]);

  // Fetch the JSON data on mount
  useEffect(() => {
    fetch('/sspro_data.json')
      .then((resp) => resp.json())
      .then((json) => setData(json))
      .catch((err) => console.error('Failed to load data', err));
  }, []);

  /**
   * Handle form submission to calculate the estimate. It validates that
   * the user has selected an area and category and provided a numeric
   * measurement. It then multiplies the measurement by the appropriate
   * price range (custom or default) and applies any discount. The
   * resulting object is stored in state and the form is hidden.
   */
  const handleCalculate = (e) => {
    e.preventDefault();
    if (selectedArea === null || selectedCategory === null) {
      return;
    }
    const measureNum = parseFloat(measurement);
    if (isNaN(measureNum) || measureNum <= 0) {
      return;
    }
    const areaObj = data.areas[selectedArea];
    const catObj = areaObj.categorias[selectedCategory];
    // Determine the price range to use: either the custom input or the default from JSON.
    // For categories that define multiple unit price ranges, fetch the matching unit entry.
    let defaultMin;
let defaultMax;
let priceUnit;

if (isHomeRemodeling && catObj.niveles) {

  const nivel = catObj.niveles[remodelLevel];

  defaultMin = nivel.precio_min;
  defaultMax = nivel.precio_max;
  priceUnit = catObj.unidad;

} else if (isFlooring && catObj.niveles) {

  const nivel = catObj.niveles[floorQuality];

  const precio =
    floorPricing === "gc"
      ? nivel.gc
      : nivel.retail;

  defaultMin = precio.precio_min;
  defaultMax = precio.precio_max;
  priceUnit = catObj.unidad;

} else if (catObj.unidades) {

  const unitEntry =
    catObj.unidades.find((u) => u.nombre === unit) ||
    catObj.unidades[0];

  defaultMin = unitEntry.precio_min;
  defaultMax = unitEntry.precio_max;
  priceUnit = unitEntry.nombre;

} else {

  defaultMin = catObj.precio_min;
  defaultMax = catObj.precio_max;
  priceUnit = catObj.unidad;

}
    const minPrice = customMinPrice !== '' ? parseFloat(customMinPrice) : defaultMin;
    const maxPrice = customMaxPrice !== '' ? parseFloat(customMaxPrice) : defaultMax;
    // Apply minimum measurement if configured
    const minimumMeasurement = catObj.minimo?.medida;
    const effectiveMeasurement = minimumMeasurement && measureNum < minimumMeasurement ? minimumMeasurement : measureNum;
    const totalMin = minPrice * effectiveMeasurement;
    const totalMax = maxPrice * effectiveMeasurement;
    // Aplicar descuento según el tipo de precio
let discount = 0;

switch (pricingType) {
  case "gc30":
    discount = 0.30;
    break;

  case "gc35":
    discount = 0.35;
    break;

  case "gc40":
    discount = 0.40;
    break;

  default:
    discount = 0;
}

let discountedMin = totalMin * (1 - discount);
let discountedMax = totalMax * (1 - discount);

    // Apply minimum charge if configured for the category (e.g., CMU work)
    const minimumCharge = catObj.minimo?.cargo_minimo;
    const discountedMinimumCharge = minimumCharge ? minimumCharge * (1 - discount) : null;
    if (discountedMinimumCharge) {
      discountedMin = Math.max(discountedMin, discountedMinimumCharge);
      discountedMax = Math.max(discountedMax, discountedMinimumCharge);
    }
if (isHomeRemodeling) {

  const totalMin = discountedMin;
  const totalMax = discountedMax;

  setResult({
    areaName: areaObj.nombre[language],
    categoryName: catObj.tipo[language],
    pricingType,
    remodelLevel: catObj.niveles ? remodelLevel : null,
    includes: catObj.incluye ? catObj.incluye[language] : [],

description: catObj.descripcion ? catObj.descripcion[language] : [],

notes: catObj.notas ? catObj.notas[language] : [],
    excludes: [],
    minimumCharge: null,
    minimumMeasurement: null,
    discountedMinimumCharge: null,
    priceMin: minPrice,
    priceMax: maxPrice,
    priceUnit: priceUnit,
    measurementEntered: measureNum,
    effectiveMeasurement: measureNum,
    measurementUnit: unit,
    totalMin: totalMin,
    totalMax: totalMax,
  });

  return;
}
    const excludes = catObj.excluye ? catObj.excluye[language] : [];
    setResult({
      areaName: areaObj.nombre[language],
      categoryName: catObj.tipo[language],
      floorQuality: isFlooring ? floorQuality : null,
      floorPricing: isFlooring ? floorPricing : null,
      pricingType: isHomeRemodeling ? pricingType : null,
      remodelLevel: catObj.niveles ? remodelLevel : null,
      includes: catObj.incluye ? catObj.incluye[language] : [],
      description: catObj.descripcion ? catObj.descripcion[language] : [],
      notes: catObj.notas ? catObj.notas[language] : [],
      excludes: excludes,
      minimumCharge: minimumCharge || null,
      minimumMeasurement: minimumMeasurement || null,
      discountedMinimumCharge: discountedMinimumCharge,
      priceMin: minPrice,
      priceMax: maxPrice,
      priceUnit: priceUnit,
      measurementEntered: measureNum,
      effectiveMeasurement: effectiveMeasurement,
      measurementUnit: unit,
      totalMin: discountedMin,
      totalMax: discountedMax,
    });
  };

  /**
   * Reset the form and result so that a new estimate can be entered.
   */
  const handleNewEstimate = () => {
    setSelectedArea(null);
    setSelectedCategory(null);
    setMeasurement('');
    setUnit('ft²');
    setResult(null);
    setCustomMinPrice('');
    setCustomMaxPrice('');
  };

    /**
   * Toggle the current language between Spanish and English. When
   * switching languages, it also updates the currently selected area
   * and category names in the result (if present) without recalculating
   * numbers.
   */
  const toggleLanguage = () => {
    const newLang = language === 'es' ? 'en' : 'es';
    setLanguage(newLang);
    // Update result names if a result already exists
    setResult((prev) => {
      if (prev && selectedArea !== null && selectedCategory !== null) {
        const areaObj = data.areas[selectedArea];
        console.log(selectedArea, areaObj.nombre.es);
        const catObj = areaObj.categorias[selectedCategory];
        return {
          ...prev,
          areaName: areaObj.nombre[newLang],
          categoryName: catObj.tipo[newLang],
          includes: catObj.incluye[newLang],
          excludes: catObj.excluye ? catObj.excluye[newLang] : null
        };
      }
      return prev;
    });
  };

  // Determine the list of measurement units to display in the unit dropdown.
  // Default units cover the common measurement types used in the calculator.
  let unitsList = ['ft²', 'Pies lineales', 'Sheet', 'Unidad Básica', 'EA'];

  // If the selected category defines unit pricing by unit (catObj.unidades),
  // limit the dropdown to those units. Otherwise, if it defines a single
  // unit (catObj.unidad) we limit to that unit (except the 'Appliances'
  // placeholder which means "lump sum").
  if (data && selectedArea !== null && selectedCategory !== null) {
    const catObj = data.areas[selectedArea].categorias[selectedCategory];
    if (catObj.unidades) {
      unitsList = catObj.unidades.map((u) => u.nombre);
    } else if (catObj.unidad && catObj.unidad !== 'Appliances') {
      unitsList = [catObj.unidad];
    }
  }

  // Translate unit labels without changing the underlying unit values.
  const unitLabels = {
    'ft²': { es: 'ft²', en: 'ft²' },
    'Pies lineales': { es: 'Pies lineales', en: 'Linear feet' },
    Sheet: { es: 'Sheet', en: 'Sheet' },
    'Unidad Básica': { es: 'Unidad Básica', en: 'Basic unit' },
    EA: { es: 'Unidad (EA)', en: 'Each (EA)' },
    Appliances: { es: '', en: '' }
  };

  const formatUnit = (u) => (unitLabels[u] ? unitLabels[u][language] : u);

  // Simple dictionary for UI labels to support both languages
  const t = {
    area: language === 'es' ? 'Área' : 'Area',
    selectArea: language === 'es' ? 'Seleccione un área' : 'Select an area',
    category: language === 'es' ? 'Categoría' : 'Category',
    selectCategory: language === 'es' ? 'Seleccione una categoría' : 'Select a category',
    unit: language === 'es' ? 'Unidad' : 'Unit',
    measurement: language === 'es' ? 'Medida' : 'Measurement',
    measurementPlaceholder: language === 'es' ? 'Ingrese la medida' : 'Enter measurement',
    // Labels for the custom price fields (now prefilled by default)
    customMin: language === 'es' ? 'Precio mínimo' : 'Min price',
    customMax: language === 'es' ? 'Precio máximo' : 'Max price',
    // Discount dropdown label
    discount: language === 'es' ? 'Descuento' : 'Discount',
    calculate: language === 'es' ? 'Calcular Estimado' : 'Calculate Estimate',
    includes: language === 'es' ? 'Incluye:' : 'Includes:',
    excludes: language === 'es' ? 'Excluye:' : 'Excludes:',
    minimum: language === 'es' ? 'Mínimo' : 'Minimum',
    unitPriceRange: language === 'es' ? 'Rango de precio unitario' : 'Unit price range',
    enteredMeasurement: language === 'es' ? 'Medida ingresada' : 'Entered measurement',
    estimatedTotal: language === 'es' ? 'Estimado total' : 'Estimated total',
    note: language === 'es'
      ? 'Estimado preliminar exclusivo para uso del vendedor / Preliminary estimate for internal sales use only'
      : 'Preliminary estimate for internal sales use only / Estimado preliminar exclusivo para uso del vendedor',
    newEstimate: language === 'es' ? 'Nueva estimación' : 'New estimate',
    discountApplied: language === 'es' ? 'Descuento aplicado' : 'Discount applied'
  };

  return (
    <div className="min-h-screen p-4 md:p-8 bg-background text-text">
      {/* Header with logo and title */}
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          {/* Logo: enlarged via height class */}
          <img
            src="/logo.png"
            alt="Logo"
            className="h-24 sm:h-32"
            style={{ objectFit: 'contain' }}
          />
          <button
            onClick={toggleLanguage}
            className="px-4 py-2 rounded-full bg-secondary text-text font-medium shadow-md"
          >
            {language.toUpperCase()}
          </button>
        </div>
        <h1 className="text-center text-2xl md:text-3xl font-bold text-primary mb-6">
          SSPRO Rough Estimate
        </h1>
        {/* Conditional rendering: show form when there is no result */}
        {!result && (
          <form
            onSubmit={handleCalculate}
            className="bg-card p-6 rounded-lg shadow-md space-y-4"
          >
            {/* Area dropdown */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="area">
                {t.area}
              </label>
              <select
                id="area"
                value={selectedArea ?? ''}
                onChange={(e) => {
                  const index = e.target.value;
                  setSelectedArea(index === '' ? null : parseInt(index));
                  setSelectedCategory(null);
                }}
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="" disabled>
                  {t.selectArea}
                </option>
                {data &&
                  data.areas.map((area, idx) => (
                    <option key={idx} value={idx}>
                      {area.nombre[language]}
                    </option>
                  ))}
              </select>
            </div>

            {/* Category dropdown */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="category">
                {t.category}
              </label>
              <select
                id="category"
                value={selectedCategory ?? ''}
                onChange={(e) => {
                  const index = e.target.value;
                  setSelectedCategory(index === '' ? null : parseInt(index));
                }}
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                disabled={selectedArea === null}
              >
                <option value="" disabled>
                  {t.selectCategory}
                </option>
                {selectedArea !== null &&
                  data.areas[selectedArea].categorias.map((cat, idx) => (
                    <option key={idx} value={idx}>
                      {cat.tipo[language]}
                    </option>
                  ))}
              </select>
            </div>
{/* Home Remodeling Level */}

{isHomeRemodeling &&
 selectedArea !== null &&
 selectedCategory !== null &&
 data?.areas[selectedArea].categorias[selectedCategory].niveles && (

<div>

<label className="block mb-1 font-medium">
  {language === "es"
    ? "Nivel de remodelación"
    : "Remodel Level"}
</label>

<select
  value={remodelLevel}
  onChange={(e)=>setRemodelLevel(e.target.value)}
  className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
>

<option value="basic">Basic</option>
<option value="standard">Standard</option>
<option value="premium">Premium</option>

</select>

</div>

)}

{/* Flooring Quality */}

{isFlooring &&
 selectedArea !== null &&
 selectedCategory !== null &&
 data?.areas[selectedArea].categorias[selectedCategory].modo === "quality" && (

<div>

<label className="block mb-1 font-medium">
  {language === "es"
    ? "Calidad"
    : "Quality"}
</label>

<select
  value={floorQuality}
  onChange={(e)=>setFloorQuality(e.target.value)}
  className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
>

<option value="base">Base</option>
<option value="standard">Standard</option>
<option value="premium">Premium</option>

</select>

</div>


)}
{isFlooring &&
 selectedArea !== null &&
 selectedCategory !== null &&(

<div>

<label className="block mb-1 font-medium">
  {language === "es" ? "Tipo de Precio" : "Price Type"}
</label>

<select
  value={floorPricing}
  onChange={(e) => setFloorPricing(e.target.value)}
  className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
>

<option value="retail">
Retail
</option>

<option value="gc">
GC


</option>

</select>

</div>

)}
            {/* Unit dropdown */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="unit">
                {t.unit}
              </label>
              <select
                id="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {unitsList.map((u) => (
                  <option key={u} value={u}>{formatUnit(u)}</option>
                ))}
              </select>
            </div>

            {/* Measurement input */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="measurement">
                {t.measurement}
              </label>
              <input
                id="measurement"
                type="number"
                min="0"
                value={measurement}
                onChange={(e) => setMeasurement(e.target.value)}
                placeholder={t.measurementPlaceholder}
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                required
                // Prevent scroll wheel from changing the value accidentally
                onWheel={(e) => {
                  e.target.blur();
                }}
              />
            </div>

            {/* Custom minimum price */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="customMin">
                {t.customMin}
              </label>
              <input
                id="customMin"
                type="number"
                min="0"
                step="any"
                value={customMinPrice}
                onChange={(e) => setCustomMinPrice(e.target.value)}
                placeholder=""
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Custom maximum price */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="customMax">
                {t.customMax}
              </label>
              <input
                id="customMax"
                type="number"
                min="0"
                step="any"
                value={customMaxPrice}
                onChange={(e) => setCustomMaxPrice(e.target.value)}
                placeholder=""
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Discount percentage (dropdown with predefined values) */}
            {isHomeRemodeling && (
<div>
  <label className="block mb-1 font-medium" htmlFor="pricingType">
    Tipo de Precio
  </label>

  <select
    id="pricingType"
    value={pricingType}
    onChange={(e) => setPricingType(e.target.value)}
    className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
  >
    <option value="retail">Retail</option>
    <option value="gc30">GC (-30%)</option>
    <option value="gc35">GC (-35%)</option>
    <option value="gc40">GC (-40%)</option>
  </select>

  <div className="mt-2 text-sm text-gray-600">

    {pricingType === "retail" &&
      "Precio estándar para clientes finales."}

    {pricingType === "gc30" &&
      "SSPRO suministra materiales rough. El General Contractor coordina el proyecto."}

    {pricingType === "gc35" &&
      "El General Contractor suministra los materiales de acabado (pisos, tile, gabinetes y puertas)."}

    {pricingType === "gc40" &&
      "Solo para volumen garantizado (2 o más proyectos firmados con el mismo General Contractor)."}

  </div>

</div>
)}

            {/* Submit button */}
            <div className="pt-4">
              <button
                type="submit"
                className="w-full py-3 rounded-md bg-primary text-white font-semibold hover:bg-primary/90 focus:outline-none"
              >
                {t.calculate}
              </button>
            </div>
          </form>
        )}

        {/* Result card */}
        {result && (
          <div className="bg-card p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-semibold text-primary mb-4">
              {result.areaName} — {result.categoryName}
            </h2>
            {isHomeRemodeling && result.remodelLevel && (
  <p className="mb-4 text-sm text-gray-600">
    <strong>
      {language === "es" ? "Nivel:" : "Remodel Level:"}
    </strong>{" "}
    {result.remodelLevel.charAt(0).toUpperCase() +
      result.remodelLevel.slice(1)}
  </p>
)}
{result.floorQuality && (
  <p className="mb-4 text-sm text-gray-600">
    <strong>
      {language === "es" ? "Calidad:" : "Quality:"}
    </strong>{" "}
    {result.floorQuality.charAt(0).toUpperCase() +
      result.floorQuality.slice(1)}
  </p>
)}

{result.floorPricing && (
  <p className="mb-4 text-sm text-gray-600">
    <strong>
      {language === "es" ? "Tipo de Precio:" : "Price Type:"}
    </strong>{" "}
    {result.floorPricing.toUpperCase()}
  </p>
)}
            <div className="mb-4">
             <h3 className="font-semibold mb-1">
  {isFlooring
    ? (language === "es" ? "Descripción" : "Description")
    : t.includes}
</h3>        
              <ul className="list-disc list-inside space-y-1">
  {(isFlooring ? result.description : result.includes)?.map((item, idx) => (
    <li key={idx}>{item}</li>
  ))}
</ul>
            </div>
             {isFlooring && result.notes && result.notes.length > 0 && (
  <div className="mb-4">
    <h3 className="font-semibold mb-1">
      {language === "es" ? "Notas" : "Notes"}
    </h3>

    <ul className="list-disc list-inside space-y-1">
      {result.notes.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  </div>
)}
            {/* Excludes section (optional) */}
            {result.excludes && result.excludes.length > 0 && (
              <div className="mb-4">
                <h3 className="font-semibold mb-1">{t.excludes}</h3>
                <ul className="list-disc list-inside space-y-1">
                  {result.excludes.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Minimum section (optional) */}
            {(result.minimumCharge || result.minimumMeasurement) && (
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-500">{t.minimum}</p>
                {result.minimumCharge && (
                  <p className="text-sm">
                    {language === 'es'
                      ? `Cargo mínimo: $${result.minimumCharge.toLocaleString()}`
                      : `Minimum charge: $${result.minimumCharge.toLocaleString()}`}
                  </p>
                )}
                {result.minimumMeasurement && (
                  <p className="text-sm">
                    {language === 'es'
                      ? `Mínimo de medida: ${result.minimumMeasurement} ${formatUnit(result.measurementUnit)}`
                      : `Minimum measurement: ${result.minimumMeasurement} ${formatUnit(result.measurementUnit)}`}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  {t.unitPriceRange}
                </p>
                <p className="text-lg font-semibold">
                  ${result.priceMin.toFixed(2)} – ${result.priceMax.toFixed(2)}
                  {/* Only display the unit if it exists and isn't the "Appliances" placeholder */}
                  {result.priceUnit && result.priceUnit !== 'Appliances' && (
                    <>
                      {' '} / {formatUnit(result.priceUnit)}
                    </>
                  )}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">
                  {t.enteredMeasurement}
                </p>
                <p className="text-lg font-semibold">
                  {result.measurementEntered} {formatUnit(result.measurementUnit)}
                                </p>
                {result.effectiveMeasurement && result.effectiveMeasurement !== result.measurementEntered && (
                  <p className="text-sm text-gray-500">
                    {language === 'es'
                      ? `Se aplicó el mínimo de medida: ${result.effectiveMeasurement} ${formatUnit(result.measurementUnit)}`
                      : `Minimum measurement applied: ${result.effectiveMeasurement} ${formatUnit(result.measurementUnit)}`}
                  </p>
                )}
               </div>
              {result.pricingType && (
  <div className="md:col-span-2">
    <p className="text-sm font-medium text-gray-500">
      Tipo de Precio
    </p>

    <p className="text-lg font-semibold">
      {result.pricingType === "retail" && "Retail"}
      {result.pricingType === "gc30" && "GC (-30%)"}
      {result.pricingType === "gc35" && "GC (-35%)"}
      {result.pricingType === "gc40" && "GC (-40%)"}
    </p>
  </div>
)}
            </div>
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-500">
                {t.estimatedTotal}
              </p>
              <p className="text-2xl font-bold text-primary">
                ${result.totalMin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} –
                ${result.totalMax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <p className="text-xs italic mb-6 text-gray-500">
              {t.note}
            </p>
            {result.areaName === "Home Remodeling" && (
            <div className="mt-6 p-4 rounded-md bg-yellow-50 border border-yellow-300">
  <h3 className="font-semibold mb-2">
    {language === "es" ? "Notas para el vendedor" : "Seller Notes"}
  </h3>

  <ul className="list-disc list-inside text-sm space-y-1">
    <li>
      {language === "es"
        ? "Casa anterior a 1980: considerar +10% a +15%."
        : "House built before 1980: consider +10% to +15%."}
    </li>

    <li>
      {language === "es"
        ? "Casa habitada durante la obra: considerar +10%."
        : "Occupied house: consider +10%."}
    </li>

    <li>
      {language === "es"
        ? "Acceso difícil / HOA / Condominio: considerar +5% a +10%."
        : "Difficult access / HOA / Condo: consider +5% to +10%."}
    </li>

    <li>
      {language === "es"
        ? "Casa vacía y acceso completo: considerar -5% a -10%."
        : "Vacant house with full access: consider -5% to -10%."}
    </li>

    <li>
      {language === "es"
        ? "No incluye estructura, ampliaciones, exterior ni permisos."
        : "Does not include structural work, additions, exterior work or permits."}
    </li>
  </ul>
</div>
)}
            <button
              onClick={handleNewEstimate}
              className="w-full py-3 rounded-md bg-secondary text-text font-semibold hover:bg-secondary/90 focus:outline-none"
            >
              {t.newEstimate}
            </button>
                   </div>
        )}
      </div>
    </div>
  );
}

export default App;