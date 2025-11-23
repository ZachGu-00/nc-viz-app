import React from 'react';

const About: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-6 max-w-4xl mx-auto">
      <div className="bg-white p-10 rounded-xl shadow-sm border border-gray-100">
        <h1 className="text-4xl font-bold text-gray-900 mb-6">About the Project</h1>
        
        <div className="prose prose-blue max-w-none">
          <p className="text-xl text-gray-600 mb-8">
            This platform visualizes the economic development and environmental sustainability of North Carolina, 
            with a specific focus on the Research Triangle area (Durham, Wake, and Orange counties) from 2001 to 2022.
          </p>

          <h3 className="text-2xl font-semibold text-gray-800 mb-4">Data Sources</h3>
          <ul className="list-disc pl-5 space-y-2 text-gray-600 mb-8">
            <li><strong>Economic Data:</strong> Bureau of Economic Analysis (BEA) - Personal Income, GDP.</li>
            <li><strong>Employment:</strong> Bureau of Labor Statistics (BLS) - Unemployment rates.</li>
            <li><strong>Environmental:</strong> EPA Air Quality System (AQS) - AQI, O3, PM2.5.</li>
            <li><strong>Climate:</strong> NOAA National Centers for Environmental Information.</li>
            <li><strong>Land Use:</strong> National Land Cover Database (NLCD).</li>
          </ul>

          <h3 className="text-2xl font-semibold text-gray-800 mb-4">Methodology</h3>
          <p className="text-gray-600 mb-4">
            The attribution analysis (SHAP-like) presented in the comparison section uses a simplified linear decomposition approach 
            to estimate the relative impact of various factors (such as industrial composition, population scale, and environmental costs) 
            on economic indicators.
          </p>
          <p className="text-gray-600">
            Data processing involved aggregating daily environmental readings to annual averages and interpolating missing values 
            where necessary to ensure continuous time-series visualization.
          </p>
        </div>
      </div>
    </div>
  );
};

export default About;



