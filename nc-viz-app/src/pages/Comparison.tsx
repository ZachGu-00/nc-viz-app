import React, { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { BarChart2, GitMerge, Activity, Info, Filter, TrendingUp } from 'lucide-react';

const Comparison: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedYear, setSelectedYear] = useState<number>(2022);
  const [selectedCounty, setSelectedCounty] = useState<string>('Durham');
  
  // Interaction State
  const [interactionFeatA, setInteractionFeatA] = useState<string>('Population');
  const [interactionFeatB, setInteractionFeatB] = useState<string>('Retail Establishments with Payroll');

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}shap_analysis.json`)
      .then(res => res.json())
      .then(d => {
        setData(d);
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, []);

  if (loading || !data) return <div className="flex justify-center items-center h-screen">Loading Advanced Analysis...</div>;

  const { global_importance, instances, model_score, features } = data;
  const years = Array.from(new Set(instances.map((i: any) => i.Year))).sort();
  const counties = Array.from(new Set(instances.map((i: any) => i.County)));
  const shapRecord = instances.find((i: any) => i.Year === selectedYear && i.County === selectedCounty);
  const actualIncome = shapRecord?.target;
  const predictedIncome = shapRecord?.prediction;
  const deltaFromBaseline = shapRecord ? shapRecord.prediction - shapRecord.base_value : 0;
  const tone = deltaFromBaseline >= 0 ? 'surged' : 'softened';
  const questionTitle = actualIncome
    ? `What drove ${selectedCounty}'s $${Math.round(actualIncome).toLocaleString()} income in ${selectedYear}?`
    : `What drives income in ${selectedCounty}?`;
  const topLocalFactors = shapRecord
    ? Object.entries(shapRecord.values)
        .sort((a: any, b: any) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, 3)
    : [];

  // --- 1. Global Feature Importance (Bar) ---
  const getGlobalImpOption = () => {
      return {
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
          grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
          xAxis: { type: 'value', name: 'Mean |SHAP Value| (Impact on Income)' },
          yAxis: { type: 'category', data: global_importance.map((i: any) => i.feature), inverse: true },
          series: [
              {
                  type: 'bar',
                  data: global_importance.map((i: any) => i.importance),
                  itemStyle: { color: '#3b82f6' }
              }
          ]
      };
  };

  // --- 2. Advanced Waterfall Chart (SHAP Force Plot Style) ---
  const getWaterfallOption = () => {
      const rec = shapRecord;
      if (!rec) return {};

      // Sort features by absolute impact for this instance
      const features = Object.keys(rec.values);
      const sortedFeatures = features.sort((a, b) => Math.abs(rec.values[b]) - Math.abs(rec.values[a]));
      
      // Prepare Waterfall Data
      let current = rec.base_value;
      const chartData = [
          { name: 'Base Value', value: rec.base_value, itemStyle: { color: '#9ca3af' } } // Grey for base
      ];
      
      // Limit to top 7 features to avoid clutter, sum rest as "Others"
      const topK = 7;
      const topFeatures = sortedFeatures.slice(0, topK);
      const otherFeatures = sortedFeatures.slice(topK);
      
      topFeatures.forEach(f => {
          const val = rec.values[f];
          chartData.push({
              name: f,
              value: val,
              itemStyle: { color: val >= 0 ? '#10b981' : '#ef4444' }
          });
      });
      
      if (otherFeatures.length > 0) {
          const otherSum = otherFeatures.reduce((acc, f) => acc + rec.values[f], 0);
          chartData.push({
              name: 'Other Features',
              value: otherSum,
              itemStyle: { color: otherSum >= 0 ? '#10b981' : '#ef4444' }
          });
      }

      // Construct Series for ECharts "Waterfall"
      // We need "Placeholder" (transparent) + "Value" bar
      const plotData = [];
      const placeholders = [];
      let accum = 0;
      
      // 1. Base
      placeholders.push(0);
      plotData.push(rec.base_value);
      accum = rec.base_value;
      
      // 2. Steps
      for (let i = 1; i < chartData.length; i++) {
          const val = chartData[i].value;
          if (val >= 0) {
              placeholders.push(accum);
              plotData.push(val);
              accum += val;
          } else {
              placeholders.push(accum + val); // val is negative
              plotData.push(Math.abs(val));
              accum += val;
          }
      }
      
      // 3. Final Total (Actual Prediction)
      // Optional: show final bar?
      placeholders.push(0);
      plotData.push(accum);
      chartData.push({ name: 'Predicted Income', value: accum, itemStyle: { color: '#6366f1' } }); // Purple for final

      return {
          title: { text: `Income Attribution: ${selectedCounty} ${selectedYear}`, left: 'center' },
          tooltip: {
              trigger: 'axis',
              formatter: (params: any) => {
                  const item = params[1]; // The visible bar
                  const rawVal = chartData[item.dataIndex].value;
                  // Show Feature Value if available
                  const featureName = chartData[item.dataIndex].name;
                  const featureVal = rec.data[featureName];
                  const valStr = featureVal !== undefined ? `<br/>Value: ${featureVal.toLocaleString()}` : '';
                  return `${item.name}: ${rawVal > 0 ? '+' : ''}${Math.round(rawVal).toLocaleString()} $${valStr}`;
              }
          },
          grid: { left: '3%', right: '4%', bottom: '10%', containLabel: true },
          xAxis: { type: 'category', data: chartData.map(d => d.name), axisLabel: { interval: 0, rotate: 30 } },
          yAxis: { type: 'value', name: 'Predicted Income ($)' },
          series: [
              {
                  name: 'Placeholder',
                  type: 'bar',
                  stack: 'Total',
                  itemStyle: { borderColor: 'transparent', color: 'transparent' },
                  data: placeholders
              },
              {
                  name: 'Impact',
                  type: 'bar',
                  stack: 'Total',
                  label: { 
                      show: true, 
                      position: 'top',
                      formatter: (params: any) => {
                          // Only show value if it fits or is significant
                          if (Math.abs(params.value) < 1) return '';
                          return params.value.toFixed(2);
                      }
                  },
                  data: chartData.map((d, i) => ({
                      value: i === 0 || i === chartData.length - 1 ? d.value : plotData[i], // Use raw value for first/last? No, plotData has height
                      itemStyle: d.itemStyle
                  }))
              }
          ]
      };
  };

  // --- 3. SHAP Summary Plot (Beeswarm-like Scatter) ---
  // X-axis: SHAP Value
  // Y-axis: Feature
  // Color: Feature Value (High=Red, Low=Blue)
  const getSummaryPlotOption = () => {
      const seriesData = [];
      const features = global_importance.map((g: any) => g.feature).slice(0, 10); // Top 10 features
      
      features.forEach((feature: string, idx: number) => {
          // Gather all data points for this feature
          const values = instances.map((i: any) => i.data[feature]);
          const shaps = instances.map((i: any) => i.values[feature]);
          
          const minVal = Math.min(...values);
          const maxVal = Math.max(...values);
          
          for (let i = 0; i < values.length; i++) {
              // Normalize value for color (0-1)
              const valNorm = (values[i] - minVal) / (maxVal - minVal || 1);
              // Add Jitter to Y
              const jitter = (Math.random() - 0.5) * 0.4; 
              
              seriesData.push({
                  value: [shaps[i], idx + jitter], // X=SHAP, Y=FeatureIndex + Jitter
                  itemStyle: {
                      color: valNorm > 0.5 ? '#ef4444' : '#3b82f6', // Red/Blue
                      opacity: 0.7
                  },
                  name: feature,
                  rawValue: values[i]
              });
          }
      });

      return {
          title: { text: 'Global Impact Distribution (SHAP Summary)', left: 'center' },
          tooltip: {
              formatter: (p: any) => {
                  return `${p.name}<br/>SHAP: ${p.value[0].toFixed(2)}<br/>Value: ${p.data.rawValue}`;
              }
          },
          grid: { top: 50, bottom: 30, left: 200, right: 50 },
          yAxis: { 
              type: 'category', 
              data: features, 
              axisLine: { show: false },
              axisTick: { show: false },
              splitLine: { show: true, lineStyle: { type: 'dashed' } }
          },
          xAxis: { 
              type: 'value', 
              name: 'SHAP Value (Impact on Income)',
              axisLabel: {
                  rotate: 30,
                  formatter: (value: number) => value.toFixed(0) 
              }
          },
          series: [{
              type: 'scatter',
              symbolSize: 6,
              data: seriesData
          }]
      };
  };

  // --- 4. Interaction Dependence Plot ---
  const getDependenceOption = () => {
      if (!interactionFeatA || !interactionFeatB) return {};
      
      // Data: [FeatureA_Value, SHAP_Main_A_Value, FeatureB_Value]
      // Wait, SHAP Dependence Plot Y-axis is usually "SHAP value for Feature A".
      // Color is Feature B Value.
      // We need to find the SHAP value for A in the records.
      
      const plotData = instances
        .map((rec: any) => {
            const xVal = rec.data?.[interactionFeatA];
            const yVal = rec.values?.[interactionFeatA];
            const colorValRaw = rec.data?.[interactionFeatB];
            const fallbackColor = rec.values?.[interactionFeatB];
            const colorVal = typeof colorValRaw === 'number'
                ? colorValRaw
                : (typeof fallbackColor === 'number' ? fallbackColor : null);

            // Skip if missing core values
            if (typeof xVal !== 'number' || typeof yVal !== 'number' || colorVal === null) {
                return null;
            }

            return {
                value: [xVal, yVal, colorVal],
                name: `${rec.County} ${rec.Year}`
            };
        })
        .filter(Boolean);

      if (!plotData.length) {
          return {
              title: { 
                  text: `Dependence: ${interactionFeatA} vs SHAP`, 
                  subtext: `Colored by ${interactionFeatB}`,
                  left: 'center' 
              },
              graphic: {
                  type: 'text',
                  left: 'center',
                  top: 'middle',
                  style: {
                      text: 'No numeric data available for the selected feature pair.',
                      fill: '#94a3b8',
                      fontSize: 16
                  }
              }
          };
      }

      const colorValues = plotData.map((d: any) => d.value[2]);
      const minColor = Math.min(...colorValues);
      const maxColor = Math.max(...colorValues);
      const sameColor = minColor === maxColor;
      
      return {
          title: { 
              text: `Dependence: ${interactionFeatA} vs SHAP`, 
              subtext: `Colored by ${interactionFeatB}`,
              left: 'center' 
          },
          tooltip: {
              trigger: 'item',
              formatter: (p: any) => {
                  return `
                    <b>${p.name}</b><br/>
                    ${interactionFeatA}: ${p.value[0]}<br/>
                    SHAP Impact: ${p.value[1].toFixed(2)}<br/>
                    ${interactionFeatB}: ${p.value[2]}
                  `;
              }
          },
          xAxis: { name: interactionFeatA, type: 'value', scale: true },
          yAxis: { name: `SHAP Value (${interactionFeatA})`, type: 'value', scale: true },
          visualMap: sameColor ? undefined : {
            min: minColor,
            max: maxColor,
            dimension: 2,
            orient: 'vertical',
            right: 0,
            top: '10%',
            text: ['High', 'Low'],
            calculable: true,
            inRange: { color: ['#3b82f6', '#eab308', '#ef4444'] }
          },
          grid: { top: 80, bottom: 30, left: 50, right: 100 },
          series: [{
              type: 'scatter',
              symbolSize: 8,
              data: plotData
          }]
      };
  };

  return (
    <div className="mt-6 space-y-16">
        {/* Minimal Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end border-b border-slate-100 pb-6">
            <div>
                <h1 className="text-4xl font-light text-slate-900 tracking-tight">Analysis</h1>
            </div>
            <div className="flex items-center gap-6">
                <div className="flex flex-col items-end">
                    <label className="text-xs text-slate-400 uppercase tracking-wider mb-1">County</label>
                    <select 
                        value={selectedCounty} 
                        onChange={(e) => setSelectedCounty(e.target.value)}
                        className="text-right bg-transparent font-medium text-slate-900 focus:outline-none"
                    >
                        {counties.map((c: any) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div className="w-px h-8 bg-slate-200"></div>
                <div className="flex flex-col items-end">
                    <label className="text-xs text-slate-400 uppercase tracking-wider mb-1">Year</label>
                    <select 
                        value={selectedYear} 
                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                        className="text-right bg-transparent font-medium text-slate-900 focus:outline-none"
                    >
                        {years.map((y: any) => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </div>
        </header>

        {/* 1. Global Context */}
        <section>
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-8">Global Feature Importance</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                    <h3 className="text-xl font-light text-slate-800 mb-4">Drivers of Income</h3>
                    <ReactECharts option={getGlobalImpOption()} style={{ height: '350px' }} />
                </div>
                <div>
                    <h3 className="text-xl font-light text-slate-800 mb-4">Impact Distribution</h3>
                    <ReactECharts option={getSummaryPlotOption()} style={{ height: '350px' }} />
                </div>
            </div>
        </section>

        {/* 2. Waterfall / Narrative */}
        <section>
             <div className="flex flex-col md:flex-row justify-between items-end mb-8">
                <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider">Attribution</h2>
                <div className="text-right">
                    <p className="text-3xl font-light text-slate-900">
                        {predictedIncome ? `$${Math.round(predictedIncome).toLocaleString()}` : '--'}
                    </p>
                    <p className="text-sm text-slate-500">Model Prediction</p>
                </div>
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                <div className="lg:col-span-2">
                    <ReactECharts option={getWaterfallOption()} style={{ height: '450px' }} />
                </div>
                <div className="space-y-6 pt-8">
                    <div>
                        <h4 className="text-lg font-medium text-slate-900 mb-2">Model Insight</h4>
                        <p className="text-slate-600 leading-relaxed">
                            {selectedCounty} {tone} relative to the baseline. 
                            Top positive drivers boosted income by <span className="text-emerald-600 font-medium">+${Math.round(topLocalFactors[0]?.[1] || 0).toLocaleString()}</span>.
                        </p>
                    </div>
                    <div className="border-t border-slate-100 pt-6">
                        <h4 className="text-sm font-medium text-slate-900 mb-4">Key Factors</h4>
                        <ul className="space-y-3">
                            {topLocalFactors.map(([feature, value]: any) => (
                                <li key={feature} className="text-sm flex justify-between">
                                    <span className="text-slate-500">{feature}</span>
                                    <span className={value >= 0 ? 'text-emerald-600' : 'text-rose-500'}>
                                        {value >= 0 ? '+' : ''}{Math.round(value).toLocaleString()}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
             </div>
        </section>

        {/* 3. Interaction */}
        <section className="pb-12">
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider">Interaction Analysis</h2>
                <div className="flex gap-6">
                    <div className="flex flex-col items-end">
                        <label className="text-xs text-slate-400 uppercase mb-1">X-Axis</label>
                        <select 
                            value={interactionFeatA} 
                            onChange={(e) => setInteractionFeatA(e.target.value)}
                            className="text-sm bg-transparent border-b border-slate-200 pb-1 text-slate-900 w-40 focus:outline-none"
                        >
                            {features.map((f: string) => <option key={f} value={f}>{f}</option>)}
                        </select>
                    </div>
                    <div className="flex flex-col items-end">
                        <label className="text-xs text-slate-400 uppercase mb-1">Color Scale</label>
                        <select 
                            value={interactionFeatB} 
                            onChange={(e) => setInteractionFeatB(e.target.value)}
                            className="text-sm bg-transparent border-b border-slate-200 pb-1 text-slate-900 w-40 focus:outline-none"
                        >
                            {features.map((f: string) => <option key={f} value={f}>{f}</option>)}
                        </select>
                    </div>
                </div>
            </div>
            <ReactECharts option={getDependenceOption()} style={{ height: '450px' }} />
        </section>
    </div>
  );
};

export default Comparison;
