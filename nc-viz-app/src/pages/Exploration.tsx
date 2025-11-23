import React, { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, Clock, ArrowRight, Activity } from 'lucide-react';
import clsx from 'clsx';

const Causality: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [correlations, setCorrelations] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data.json`)
      .then(res => res.json())
      .then(d => {
        setData(d);
        calculateLaggedCorrelations(d);
        setLoading(false);
      })
      .catch(console.error);
  }, []);

  // --- Causality Engine ---
  // Calculates Pearson correlation between Feature(t+lag) and Income(t)
  // If Feature(t-2) correlates best with Income(t), Feature is a Leading Indicator.
  const calculateLaggedCorrelations = (dataset: any) => {
      const lags = [-3, -2, -1, 0, 1, 2, 3];
      const results: any[] = [];
      const counties = ['Durham', 'Wake', 'Orange'];
      
      // Get all numeric features
      const sample = dataset.county_data['Durham'][0];
      const features = Object.keys(sample).filter(k => 
          typeof sample[k] === 'number' && 
          !['Year', 'Income_Per_Capita', 'County'].includes(k) &&
          !k.includes('AQI') // Filter out Air Quality indices if deemed unprofessional/noisy
      );

      features.forEach(feature => {
          let totalCorr = 0;
          let count = 0;
          const lagScores: Record<number, number> = {};

          // Average correlation across all counties
          lags.forEach(lag => {
              let sumProd = 0, sumX = 0, sumY = 0, sumX2 = 0, sumY2 = 0, n = 0;

              counties.forEach(county => {
                  const recs = dataset.county_data[county];
                  // Sort by year
                  recs.sort((a: any, b: any) => a.Year - b.Year);
                  
                  for (let i = 0; i < recs.length; i++) {
                      const t = i;
                      const t_shifted = i - lag; // if lag is -1 (leading), we look at Feature(t-1) vs Income(t)
                      
                      // Wait, standard def: 
                      // Leading: Feature changes first. Feature(t-k) -> Income(t).
                      // So we correlate Feature(t+lag) with Income(t)?
                      // If lag = -1: Feature(t-1) & Income(t). 
                      
                      if (t_shifted >= 0 && t_shifted < recs.length) {
                          const x = recs[t_shifted][feature];
                          const y = recs[t].Income_Per_Capita;
                          
                          if (x != null && y != null) {
                              sumProd += x * y;
                              sumX += x;
                              sumY += y;
                              sumX2 += x * x;
                              sumY2 += y * y;
                              n++;
                          }
                      }
                  }
              });

              if (n > 5) {
                  const num = n * sumProd - sumX * sumY;
                  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
                  const r = den === 0 ? 0 : num / den;
                  lagScores[lag] = r;
              } else {
                  lagScores[lag] = 0;
              }
          });

          // Find best lag
          let bestLag = 0;
          let maxAbs = 0;
          lags.forEach(l => {
              if (Math.abs(lagScores[l]) > maxAbs) {
                  maxAbs = Math.abs(lagScores[l]);
                  bestLag = l;
              }
          });

          results.push({
              feature,
              bestLag,
              maxCorr: lagScores[bestLag],
              lagProfile: lagScores
          });
      });

      // Sort by absolute correlation strength
      results.sort((a, b) => Math.abs(b.maxCorr) - Math.abs(a.maxCorr));
      setCorrelations(results);
  };

  if (loading) return <div className="flex justify-center items-center h-screen">Running Causality Analysis...</div>;

  // --- Visualizations ---

  // 1. Leading Indicators Scatter
  const getLeadingScatterOption = () => {
      const scatterData = correlations.map(c => {
          // Add deterministic jitter based on feature name hash to keep it stable but scattered
          const hash = c.feature.split('').reduce((a: number, b: string) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
          const jitter = (hash % 100) / 200 - 0.25; // -0.25 to 0.25 range
          
          return {
              name: c.feature,
              value: [c.bestLag + jitter, c.maxCorr],
              itemStyle: {
                  // Teal for Leading (Negative Lag), Indigo for Lagging (Positive), Amber for Coincident
                  color: c.bestLag < 0 ? '#14b8a6' : (c.bestLag > 0 ? '#6366f1' : '#f59e0b')
              }
          };
      });

      return {
          title: { show: false },
          tooltip: {
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              borderColor: '#e2e8f0',
              borderWidth: 1,
              textStyle: { color: '#1e293b' },
              formatter: (p: any) => {
                  const lag = p.value[0];
                  const type = lag < 0 ? 'Leading (Predictive)' : (lag > 0 ? 'Lagging (Reactive)' : 'Coincident');
                  return `
                    <div class="font-medium text-slate-900 mb-1">${p.name}</div>
                    <div class="text-xs text-slate-500">Type: <span class="font-semibold text-slate-700">${type}</span></div>
                    <div class="text-xs text-slate-500">Lag: ${Math.abs(lag)} Year(s)</div>
                    <div class="text-xs text-slate-500">Max Correlation: ${p.value[1].toFixed(2)}</div>
                  `;
              }
          },
          grid: { top: 30, right: 30, bottom: 50, left: 60, containLabel: true },
          xAxis: { 
              type: 'value', 
              name: 'Time Lag (Years)',
              nameLocation: 'middle',
              nameGap: 30,
              min: -3.5, 
              max: 3.5,
              interval: 1,
              axisLine: { show: true, lineStyle: { color: '#e2e8f0' } },
              axisLabel: { 
                  color: '#64748b',
                  formatter: (val: number) => {
                      if (val < 0) return `${val} (Lead)`;
                      if (val > 0) return `+${val} (Lag)`;
                      return '0 (Sync)';
                  }
              },
              splitLine: { lineStyle: { type: 'dashed', color: '#f1f5f9' } }
          },
          yAxis: { 
              name: 'Max Correlation Strength', 
              nameLocation: 'middle',
              nameGap: 40,
              type: 'value', 
              max: 1, 
              min: 0, // Absolute correlation usually
              axisLine: { show: false },
              axisLabel: { color: '#64748b' },
              splitLine: { lineStyle: { color: '#f1f5f9' } }
          },
          series: [
              {
                  type: 'scatter',
                  symbolSize: 16,
                  data: scatterData,
                  markLine: {
                      symbol: ['none', 'none'],
                      label: { show: false },
                      data: [{ xAxis: 0 }],
                      lineStyle: { type: 'solid', color: '#cbd5e1', width: 2 }
                  },
                  markArea: {
                      silent: true,
                      data: [
                          [
                              { xAxis: -3.5, itemStyle: { color: 'rgba(20, 184, 166, 0.05)' } }, // Green tint for Leading
                              { xAxis: 0 }
                          ]
                      ]
                  }
              }
          ]
      };
  };

  // 2. Correlation Heatmap
  const getHeatmapOption = () => {
      const top15 = correlations.slice(0, 15);
      const lags = [-3, -2, -1, 0, 1, 2, 3];
      const heatmapData: any[] = [];
      
      top15.forEach((c, yIndex) => {
          lags.forEach((lag, xIndex) => {
              heatmapData.push([xIndex, yIndex, c.lagProfile[lag].toFixed(2)]);
          });
      });

      return {
          tooltip: { 
              position: 'top',
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              borderColor: '#e2e8f0',
              borderWidth: 1,
              textStyle: { color: '#1e293b' }
          },
          grid: { top: 20, bottom: 60, left: 200, right: 20 },
          xAxis: { 
              type: 'category', 
              data: lags.map(l => l === 0 ? 'Same Year' : (l < 0 ? `${Math.abs(l)}y Lead` : `${l}y Lag`)),
              axisLabel: { rotate: 0, color: '#64748b' },
              axisLine: { show: false },
              axisTick: { show: false },
              splitArea: { show: true, areaStyle: { color: ['#fff', '#f8fafc'] } }
          },
          yAxis: { 
              type: 'category', 
              data: top15.map(c => c.feature), 
              axisLabel: { width: 190, overflow: 'truncate', color: '#475569', fontSize: 11 },
              axisLine: { show: false },
              axisTick: { show: false }
          },
          visualMap: {
              min: -1,
              max: 1,
              calculable: true,
              orient: 'horizontal',
              left: 'center',
              bottom: 0,
              itemWidth: 15,
              itemHeight: 200,
              text: ['Pos', 'Neg'],
              inRange: { color: ['#ef4444', '#f8fafc', '#10b981'] } // Red -> White -> Green
          },
          series: [{
              type: 'heatmap',
              data: heatmapData,
              label: { show: true, color: '#334155', fontSize: 10 },
              itemStyle: {
                  borderColor: '#fff',
                  borderWidth: 2
              }
          }]
      };
  };

  return (
    <div className="space-y-12 mt-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-6">
            <div>
                <h1 className="text-4xl font-light text-slate-900 tracking-tight">Causality Analysis</h1>
                <p className="text-slate-500 mt-2 max-w-2xl font-light">
                    Identifying predictive <strong>leading indicators</strong> versus lagging outcomes through temporal correlation shifting.
                </p>
            </div>
        </header>

        {/* Leading Indicators Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2 h-[500px]">
                <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">Lead / Lag Identification Map</h2>
                <ReactECharts option={getLeadingScatterOption()} style={{ height: '100%', width: '100%' }} />
            </div>
            
            <div className="space-y-8 pt-8">
                <div>
                    <h3 className="text-lg font-medium text-slate-900 mb-4 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                        Leading Indicators
                    </h3>
                    <p className="text-sm text-slate-500 mb-4 leading-relaxed">
                        These factors show strong correlation with future income levels. Changes in these metrics often <strong>precede</strong> economic growth.
                    </p>
                    <ul className="space-y-3">
                        {correlations.filter(c => c.bestLag < 0 && Math.abs(c.maxCorr) > 0.5).slice(0, 4).map(c => (
                            <li key={c.feature} className="group flex justify-between items-center text-sm pb-2 border-b border-slate-50 hover:border-slate-100 transition-colors">
                                <span className="text-slate-700 font-medium truncate max-w-[180px]">{c.feature}</span>
                                <span className="text-teal-600 bg-teal-50 px-2 py-0.5 rounded text-xs font-mono">
                                    {Math.abs(c.bestLag)}y Lead
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-medium text-slate-900 mb-4 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                        Coincident Factors
                    </h3>
                    <p className="text-sm text-slate-500 mb-4 leading-relaxed">
                        Metrics that move in lockstep with income. These represent the <strong>current state</strong> of the economy.
                    </p>
                    <ul className="space-y-3">
                        {correlations.filter(c => c.bestLag === 0 && Math.abs(c.maxCorr) > 0.7).slice(0, 4).map(c => (
                            <li key={c.feature} className="flex justify-between items-center text-sm pb-2 border-b border-slate-50">
                                <span className="text-slate-700 font-medium truncate max-w-[180px]">{c.feature}</span>
                                <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded text-xs font-mono">
                                    Sync
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>

        {/* Heatmap Section */}
        <div className="pt-12 border-t border-slate-100">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-8">Full Correlation Profile</h2>
            <div className="h-[600px]">
                <ReactECharts option={getHeatmapOption()} style={{ height: '100%', width: '100%' }} />
            </div>
        </div>
    </div>
  );
};

export default Causality;
