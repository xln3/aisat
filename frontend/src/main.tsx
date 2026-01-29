import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import App from './App';
import './index.css';

const spaceTheme = {
  token: {
    colorPrimary: '#00d4ff',
    colorBgBase: '#0a0e1a',
    colorBgContainer: '#141b2d',
    colorBgElevated: '#1f2940',
    colorBorder: '#2d3a52',
    colorText: '#e6f0ff',
    colorTextSecondary: '#8892b0',
    borderRadius: 4,
  },
  algorithm: theme.darkAlgorithm,
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider locale={zhCN} theme={spaceTheme}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </React.StrictMode>
);
