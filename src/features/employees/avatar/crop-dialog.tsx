"use client";

import { useState } from "react";
import { ZoomInIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Cropper from "react-easy-crop";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CropArea } from "./image";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

type CropDialogProps = {
  /** Link blob: của ảnh vừa chọn. */
  imageUrl: string;
  onCancel: () => void;
  /** Trình duyệt không mở được ảnh. */
  onUnreadable: () => void;
  /** Vùng đã chọn, theo điểm ảnh của ảnh gốc. */
  onConfirm: (area: CropArea) => void;
};

/** Khung căn ảnh đại diện: kéo để chọn vùng, phóng to; khung tròn đúng như ảnh sẽ hiện. */
export function CropDialog({ imageUrl, onCancel, onUnreadable, onConfirm }: CropDialogProps) {
  const t = useTranslations("Account.Avatar.crop");
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<CropArea | null>(null);

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {/* Cropper tự trải kín khối cha: khối cha phải có vị trí tương đối và chiều cao. */}
        <div className="relative h-72 w-full overflow-hidden rounded-lg bg-muted">
          <Cropper
            image={imageUrl}
            crop={position}
            zoom={zoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            aspect={1}
            cropShape="round"
            showGrid={false}
            keyboardStep={10}
            onCropChange={setPosition}
            onZoomChange={setZoom}
            onCropComplete={(_percentages, pixels) => setArea(pixels)}
            mediaProps={{ onError: onUnreadable }}
          />
        </div>
        <label className="flex items-center gap-3">
          <ZoomInIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label={t("zoom")}
            className="w-full accent-primary"
          />
        </label>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="button" disabled={!area} onClick={() => area && onConfirm(area)}>
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
