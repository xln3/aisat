/**
 * 顶部导航栏
 */
import { useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import {
  GlobalOutlined,
  PlayCircleOutlined,
  DatabaseOutlined,
  ReadOutlined,
  InfoCircleOutlined,
  BookOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import './Header.css';

const { Header: AntHeader } = Layout;

const menuItems = [
  { key: '/', label: '实时', icon: <GlobalOutlined /> },
  { key: '/demo', label: '演示', icon: <PlayCircleOutlined /> },
  { key: '/data', label: '数据', icon: <DatabaseOutlined /> },
  { key: '/news', label: '动态', icon: <ReadOutlined /> },
  { key: '/education', label: '科普', icon: <BookOutlined /> },
  { key: '/admin', label: '管理', icon: <SettingOutlined /> },
  { key: '/about', label: '关于', icon: <InfoCircleOutlined /> },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  return (
    <AntHeader className="app-header">
      <div className="header-logo">
        <span className="logo-icon">🛰️</span>
        <span className="logo-text">星载 AI 卫星追踪</span>
      </div>
      <Menu
        mode="horizontal"
        selectedKeys={[location.pathname]}
        items={menuItems}
        onClick={handleMenuClick}
        className="header-menu"
      />
    </AntHeader>
  );
}
