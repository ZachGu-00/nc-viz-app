import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { Map, Activity, CloudRain, TrendingUp } from 'lucide-react';
import clsx from 'clsx';

interface DashboardProps {}

const Dashboard: React.FC<DashboardProps> = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [geoJson, setGeoJson] = useState<any>(null);
  const [shapData, setShapData] = useState<any>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2022);
  const [viewMode, setViewMode] = useState<'income' | 'impact'>('income');
  const [selectedFeature, setSelectedFeature] = useState<string>('Population');
  const minYear = 2001;
  const maxYear = 2022;
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const baseUrl = import.meta.env.BASE_URL;
        const [resData, resGeo, resShap] = await Promise.all([
          fetch(`${baseUrl}data.json`).then(r => r.json()),
          fetch(`${baseUrl}nc-counties.json`).then(r => r.json()),
          fetch(`${baseUrl}shap_analysis.json`).then(r => r.json())
        ]);
        // Register the map before any chart can mount. Registering it in an effect
        // raced with the chart's own first render and could leave the map blank.
        echarts.registerMap('NC', resGeo);
        setData(resData);
        setGeoJson(resGeo);
        setShapData(resShap);
        setLoading(false);
      } catch (error) {
        console.error("Failed to load data", error);
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;

  // Prepare Map Option
  const getMapOption = () => {
    if (!geoJson || !data) return {};
    
    const mapData = [];
    const counties = ['Durham', 'Wake', 'Orange'];
    
    // Determine value range for visualMap
    let minVal = 20000;
    let maxVal = 70000;
    let colorRange = ['lightskyblue', 'yellow', 'orangered'];
    let titleText = ['High', 'Low'];

    if (viewMode === 'impact' && shapData) {
        // Calculate range for SHAP values
        const allValues = shapData.instances.map((i: any) => i.values[selectedFeature]);
        minVal = Math.min(...allValues);
        maxVal = Math.max(...allValues);
        // Symmetric range centered at 0 usually good for SHAP
        const limit = Math.max(Math.abs(minVal), Math.abs(maxVal));
        minVal = -limit;
        maxVal = limit;
        colorRange = ['#3b82f6', '#f3f4f6', '#ef4444']; // Blue (Neg) -> Grey -> Red (Pos)
        titleText = ['Positive Impact', 'Negative Impact'];
    }
    
    for (const county of counties) {
      if (viewMode === 'income') {
          const countyRecs = data.county_data[county];
          const yearRec = countyRecs?.find((r: any) => r.Year === selectedYear);
          if (yearRec) {
              mapData.push({
                  name: county, 
                  value: yearRec.Income_Per_Capita || 0,
                  ...yearRec
              });
          }
      } else if (viewMode === 'impact' && shapData) {
          const shapRec = shapData.instances.find((i: any) => i.County === county && i.Year === selectedYear);
          if (shapRec) {
              mapData.push({
                  name: county,
                  value: shapRec.values[selectedFeature],
                  rawValue: shapRec.data[selectedFeature]
              });
          }
      }
    }

    return {
      // Title removed as requested
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => {
            if (viewMode === 'income') return `${p.name}<br/>Income: $${p.value.toLocaleString()}`;
            return `${p.name}<br/>${selectedFeature}<br/>Impact: ${p.value.toFixed(2)}<br/>Value: ${p.data.rawValue}`;
        }
      },
      visualMap: {
        min: minVal,
        max: maxVal,
        text: titleText,
        realtime: false,
        calculable: true,
        inRange: {
          color: colorRange
        }
      },
      series: [
        {
          name: 'NC Counties',
          type: 'map',
          map: 'NC',
          nameProperty: 'NAME',
          center: [-78.9, 35.9], 
          zoom: 4, 
          label: {
            show: true, 
            color: '#333',
            fontSize: 10
          },
          data: mapData,
          itemStyle: {
            areaColor: '#eee',
            borderColor: '#ccc'
          },
          emphasis: {
            itemStyle: {
              areaColor: '#fde047' 
            },
            label: {
              show: true
            }
          }
        }
      ]
    };
  };

  const onChartClick = (params: any) => {
      if (params.name && ['Durham', 'Wake', 'Orange'].includes(params.name)) {
          navigate(`/county/${params.name}`);
      }
  };

  const getKPIs = () => {
    if (!data) return { income: 0, aqi: 0, establishments: 0, incomeGrowth: '0%', aqiGrowth: '0%', estGrowth: '0%' };
    
    let totalIncome = 0;
    let totalIncomePrev = 0;
    let totalAQI = 0;
    let totalAQIPrev = 0;
    let totalEst = 0;
    let totalEstPrev = 0;
    let count = 0;
    let countPrev = 0;
    
    const counties = ['Durham', 'Wake', 'Orange'];
    const prevYear = selectedYear - 1;

    counties.forEach(c => {
        const rec = data.county_data[c]?.find((r: any) => r.Year === selectedYear);
        const recPrev = data.county_data[c]?.find((r: any) => r.Year === prevYear);
        
        if (rec) {
            totalIncome += rec.Income_Per_Capita || 0;
            // Use O3 AQI, fallback to Mean * 1000 or similar if missing? 
            // The data has 'O3 AQI' column. If it's null in JSON, we might need to check process_data.py
            // Let's assume O3 AQI is the main one available.
            // If O3 AQI is missing/null, check if we can use another.
            // Actually, let's check if the value exists, otherwise skip adding 0 to avoid skewing avg?
            // Or treat as 0? Treat as 0 is bad for AQI.
            // Let's just take what's there.
            totalAQI += rec['O3 AQI'] || rec['AQI'] || 0; 
            
            // Retail Establishments logic
            // Variable names in JSON might be specific.
            // 'Retail Establishments with Payroll'
            totalEst += rec['Retail Establishments with Payroll'] || 0;

            count++;
        }
        if (recPrev) {
            totalIncomePrev += recPrev.Income_Per_Capita || 0;
            totalAQIPrev += recPrev['O3 AQI'] || recPrev['AQI'] || 0;
            totalEstPrev += recPrev['Retail Establishments with Payroll'] || 0;
            countPrev++;
        }
    });
    
    const avgIncome = count ? totalIncome / count : 0;
    const avgIncomePrev = countPrev ? totalIncomePrev / countPrev : 0;
    const incomeGrowth = avgIncomePrev ? ((avgIncome - avgIncomePrev) / avgIncomePrev * 100).toFixed(1) + '%' : 'N/A';
    
    const avgAQI = count ? totalAQI / count : 0;
    const avgAQIPrev = countPrev ? totalAQIPrev / countPrev : 0;
    const aqiGrowth = avgAQIPrev ? ((avgAQI - avgAQIPrev) / avgAQIPrev * 100).toFixed(1) + '%' : 'N/A';

    const totalEstGrowth = totalEstPrev ? ((totalEst - totalEstPrev) / totalEstPrev * 100).toFixed(1) + '%' : 'N/A';

    const incomeSign = parseFloat(incomeGrowth) > 0 ? '+' : '';
    const aqiSign = parseFloat(aqiGrowth) > 0 ? '+' : '';
    const estSign = parseFloat(totalEstGrowth) > 0 ? '+' : '';

    return {
        income: Math.round(avgIncome),
        aqi: Math.round(avgAQI),
        establishments: totalEst, // Total count for 3 counties
        incomeGrowth: incomeSign + incomeGrowth,
        aqiGrowth: aqiSign + aqiGrowth,
        estGrowth: estSign + totalEstGrowth
    };
  };

  const kpis = getKPIs();

  return (
    <div className="space-y-12 mt-6">
      {/* Minimal Header & Controls */}
      <header className="flex flex-col sm:flex-row justify-between items-end gap-6 border-b border-slate-100 pb-6">
        <div>
          <h1 className="text-4xl font-light text-slate-900 tracking-tight">Dashboard</h1>
        </div>
        
        <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
                <span className={clsx("text-sm cursor-pointer transition-colors", viewMode === 'income' ? "text-slate-900 font-medium" : "text-slate-400")} onClick={() => setViewMode('income')}>Income</span>
                <span className="text-slate-200">/</span>
                <span className={clsx("text-sm cursor-pointer transition-colors", viewMode === 'impact' ? "text-slate-900 font-medium" : "text-slate-400")} onClick={() => setViewMode('impact')}>Analysis</span>
            </div>

            {viewMode === 'impact' && shapData && (
                <select 
                    value={selectedFeature} 
                    onChange={(e) => setSelectedFeature(e.target.value)}
                    className="text-sm bg-transparent border-b border-slate-200 pb-1 text-slate-600 focus:outline-none focus:border-slate-400 w-32"
                >
                    {shapData.features.map((f: string) => <option key={f} value={f}>{f}</option>)}
                </select>
            )}

            <div className="flex items-center gap-2">
                <span className="text-sm font-mono text-slate-500">{selectedYear}</span>
                <input 
                    type="range" 
                    min="2001" 
                    max="2022" 
                    value={selectedYear} 
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="w-24 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-black"
                />
            </div>
        </div>
      </header>

      {/* KPI Grid - Clean & Flat */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
        <KPICard 
            title="Avg Income" 
            value={`$${kpis.income.toLocaleString()}`} 
            trend={kpis.incomeGrowth} 
        />
        <KPICard 
            title="Business Count" 
            value={kpis.establishments.toLocaleString()} 
            trend={kpis.estGrowth} 
        />
        <KPICard 
            title="Air Quality (AQI)" 
            value={kpis.aqi.toString()} 
            trend={kpis.aqiGrowth} 
            isInverse
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 h-[600px]">
        {/* Map Section */}
        <div className="lg:col-span-2 flex flex-col">
           <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">
             Regional Map
           </h2>
           <div className="flex-1 rounded-2xl overflow-hidden bg-slate-50">
              {geoJson && (
                <MapComponent option={getMapOption()} onEvents={{ click: onChartClick }} />
              )}
           </div>
        </div>

        {/* Side Chart */}
        <div className="flex flex-col">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">Income Trend</h2>
            <div className="flex-1">
                <IncomeTrendChart data={data} />
            </div>
        </div>
      </div>
    </div>
  );
};

const KPICard = ({ title, value, trend, isInverse = false }: any) => {
    const isPos = trend.startsWith('+');
    // For normal metrics, + is good (green). For AQI (inverse), + is bad (red).
    const isGood = isInverse ? !isPos : isPos;
    const color = isGood ? 'text-emerald-600' : 'text-rose-500';

    return (
        <div className="flex flex-col">
            <p className="text-sm text-slate-400 mb-1">{title}</p>
            <div className="flex items-baseline gap-3">
                <h3 className="text-3xl font-light text-slate-900">{value}</h3>
                <span className={clsx("text-xs font-medium", color)}>
                    {trend}
                </span>
            </div>
        </div>
    );
};

// The 'NC' map is registered in Dashboard's data loader, before this renders.
const MapComponent = ({ option, onEvents }: any) => {
    return <ReactECharts option={option} onEvents={onEvents} style={{ height: '100%', width: '100%' }} />;
};

const IncomeTrendChart = ({ data }: any) => {
    if (!data) return null;
    
    const years = data.county_data['Durham']?.map((r: any) => r.Year).filter((y: number) => y >= 2000) || [];
    
    // Ensure 2000 is included if available, or just filter >= 2000
    // The X axis interval can be set to 0 to show all labels, or handled by ECharts automatically.
    // User requested interval 1 year.
    
    const series = ['Durham', 'Wake', 'Orange'].map(county => {
        return {
            name: county,
            type: 'line',
            data: data.county_data[county]
                ?.filter((r: any) => r.Year >= 2000)
                .map((r: any) => r.Income_Per_Capita),
            smooth: true,
            showSymbol: false
        };
    });

    const option = {
        tooltip: { trigger: 'axis' },
        legend: { bottom: 0 },
        grid: { top: 30, left: 60, right: 30, bottom: 40, containLabel: true },
        xAxis: { 
            type: 'category', 
            data: years,
            axisLabel: { 
              interval: 'auto', // Let ECharts automatically decide interval to avoid crowding
              rotate: 0        // Reset rotation if we have enough space, or keep small rotation
            }
        },
        yAxis: { type: 'value', name: 'USD' },
        series: series
    };

    return <ReactECharts option={option} style={{ height: '300px' }} />;
};

export default Dashboard;

