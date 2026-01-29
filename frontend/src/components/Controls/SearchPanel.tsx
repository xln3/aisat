/**
 * 卫星搜索面板
 */
import { useState, useMemo, useCallback } from 'react';
import { Input, List, Tag, Empty } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import debounce from 'lodash/debounce';
import { useSatelliteStore } from '../../stores/satelliteStore';
import type { Satellite } from '../../types/satellite';
import './Controls.css';

export const SearchPanel: React.FC = () => {
  const [query, setQuery] = useState('');
  const { satellites, search, searchResults, selectSatelliteByNorad } = useSatelliteStore();

  const debouncedSearch = useMemo(
    () => debounce((q: string) => search(q), 300),
    [search]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setQuery(value);
      debouncedSearch(value);
    },
    [debouncedSearch]
  );

  const handleSelect = useCallback(
    (sat: Satellite) => {
      selectSatelliteByNorad(sat.norad_id);
    },
    [selectSatelliteByNorad]
  );

  const getTagColor = (tag: string) => {
    switch (tag) {
      case 'AI':
        return 'red';
      case 'high_compute':
        return 'orange';
      case 'AI_SoC':
        return 'gold';
      case 'AIRAN':
        return 'purple';
      default:
        return 'blue';
    }
  };

  return (
    <div className="search-panel">
      <Input
        prefix={<SearchOutlined />}
        placeholder="搜索卫星名称、NORAD ID、星座..."
        value={query}
        onChange={handleChange}
        allowClear
        onClear={() => {
          setQuery('');
          search('');
        }}
      />

      {query && (
        <div className="search-results">
          <List
            dataSource={searchResults}
            locale={{
              emptyText: <Empty description="未找到匹配的卫星" image={Empty.PRESENTED_IMAGE_SIMPLE} />,
            }}
            renderItem={(sat) => (
              <List.Item onClick={() => handleSelect(sat)} className="search-result-item">
                <div className="sat-info">
                  <span className="sat-name">{sat.name}</span>
                  <span className="sat-norad">#{sat.norad_id}</span>
                </div>
                <div className="sat-tags">
                  {sat.is_special &&
                    sat.special_tags?.map((tag) => (
                      <Tag key={tag} color={getTagColor(tag)}>
                        {tag}
                      </Tag>
                    ))}
                  {sat.constellation && <Tag color="cyan">{sat.constellation}</Tag>}
                </div>
              </List.Item>
            )}
          />
        </div>
      )}
    </div>
  );
};

export default SearchPanel;
