import React, { useState } from 'react';

const VideoUpload = () => {
  // 状态管理
  const [file, setFile] = useState(null);       // 选中的视频文件
  const [isUploading, setIsUploading] = useState(false);  // 上传中状态
  const [result, setResult] = useState(null);   // 后端响应结果
  const [message, setMessage] = useState('');   // 提示信息（成功/错误）

  // 处理文件选择
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      // 验证文件类型（仅允许MP4）
      if (selected.type === 'video/mp4') {
        setFile(selected);
        setMessage(`已选择文件: ${selected.name}`);
      } else {
        setMessage('请选择MP4格式的视频文件！');
        setFile(null);
      }
    }
  };

  // 处理上传逻辑
  const handleUpload = async () => {
    if (!file) {
      setMessage('请先选择视频文件！');
      return;
    }

    setIsUploading(true);
    setMessage('正在上传并处理...');
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('videoFile', file);  // 与后端接口参数名一致

      // 调用后端接口
      const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-video', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`上传失败，状态码: ${response.status}`);
      }

      const data = await response.json();
      setMessage('处理成功！');
      setResult(data);  // 保存后端响应结果
    } catch (err) {
      setMessage(`错误: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>视频上传处理工具</h2>
      
      {/* 文件选择区域 */}
      <div style={inputContainer}>
        <input
          type="file"
          accept="video/mp4"
          onChange={handleFileSelect}
          style={fileInputStyle}
          id="video-upload"
        />
        <label htmlFor="video-upload" style={labelStyle}>
          点击选择MP4视频
        </label>
      </div>

      {/* 提示信息 */}
      <p style={messageStyle}>{message}</p>

      {/* 上传按钮 */}
      <button
        onClick={handleUpload}
        disabled={!file || isUploading}
        style={buttonStyle(isUploading)}
      >
        {isUploading ? '处理中...' : '上传并处理视频'}
      </button>

      {/* 结果展示区域 */}
      {result && (
        <div style={resultStyle}>
          <h3>后端响应结果：</h3>
          <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
};

// 样式定义（内联样式，避免依赖外部CSS文件）
const containerStyle = {
  maxWidth: '800px',
  margin: '0 auto',
  padding: '20px',
  fontFamily: 'Arial, sans-serif',
};

const titleStyle = {
  color: '#333',
  textAlign: 'center',
};

const inputContainer = {
  margin: '20px 0',
  textAlign: 'center',
};

const fileInputStyle = {
  display: 'none', // 隐藏原生input，用label美化
};

const labelStyle = {
  padding: '10px 20px',
  border: '2px dashed #666',
  borderRadius: '4px',
  cursor: 'pointer',
  color: '#333',
  transition: 'all 0.3s',
};

const messageStyle = {
  color: '#666',
  textAlign: 'center',
  minHeight: '24px',
};

const buttonStyle = (isDisabled) => ({
  backgroundColor: isDisabled ? '#ccc' : '#4CAF50',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  borderRadius: '4px',
  cursor: isDisabled ? 'not-allowed' : 'pointer',
  fontSize: '16px',
  display: 'block',
  margin: '0 auto',
  transition: 'background-color 0.3s',
});

const resultStyle = {
  marginTop: '30px',
  padding: '15px',
  border: '1px solid #ddd',
  borderRadius: '4px',
  backgroundColor: '#f9f9f9',
};

const preStyle = {
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontSize: '14px',
  color: '#333',
};

export default VideoUpload;