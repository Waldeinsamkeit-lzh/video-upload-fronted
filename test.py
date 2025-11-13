
import cv2
import os

def get_video_info(video_path):
    if not os.path.exists(video_path):
        print(f"❌ 视频文件不存在：{video_path}")
        return None
    
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"❌ 无法打开视频：{video_path}")
        return None
    
    # 核心信息
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))  # 总帧数
    fps = cap.get(cv2.CAP_PROP_FPS)                        # 帧率（帧/秒）
    duration = total_frames / fps if fps > 0 else 0        # 时长（秒）
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))          # 宽度（像素）
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))        # 高度（像素）
    
    cap.release()
    
    return {
        "总帧数": total_frames,
        "帧率": round(fps, 2),
        "时长": f"{round(duration, 2)}秒",
        "分辨率": f"{width}×{height}"
    }

# 测试
if __name__ == "__main__":
    video_path =  r"E:\dataset\video3\2222.mp4"
    info = get_video_info(video_path)
    if info:
        print("✅ 视频信息：")
        for key, value in info.items():
            print(f"  {key}：{value}")