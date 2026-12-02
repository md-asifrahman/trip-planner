package com.tripplanner.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.tripplanner.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class CloudinaryService {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryService.class);

    private final Cloudinary cloudinary;
    private final String folder;
    private final boolean configured;

    public CloudinaryService(
            @Value("${app.cloudinary.cloud-name:}") String cloudName,
            @Value("${app.cloudinary.api-key:}") String apiKey,
            @Value("${app.cloudinary.api-secret:}") String apiSecret,
            @Value("${app.cloudinary.folder:trip-planner}") String folder
    ) {
        this.folder = folder == null || folder.isBlank() ? "trip-planner" : folder.trim();
        this.configured = notBlank(cloudName) && notBlank(apiKey) && notBlank(apiSecret);
        if (configured) {
            this.cloudinary = new Cloudinary(ObjectUtils.asMap(
                    "cloud_name", cloudName.trim(),
                    "api_key", apiKey.trim(),
                    "api_secret", apiSecret.trim(),
                    "secure", true
            ));
        } else {
            this.cloudinary = null;
        }
    }

    public boolean isConfigured() {
        return configured;
    }

    /**
     * Uploads an image (data URL, remote URL, or file bytes encoded by caller as data URL)
     * and returns the Cloudinary secure HTTPS URL.
     */
    public String uploadAvatar(String userId, String imageDataOrUrl) {
        requireConfigured();
        if (imageDataOrUrl == null || imageDataOrUrl.isBlank()) {
            throw ApiException.badRequest("Image data is required");
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> result = cloudinary.uploader().upload(
                    imageDataOrUrl,
                    ObjectUtils.asMap(
                            "folder", folder,
                            "public_id", "avatar-" + userId,
                            "overwrite", true,
                            "invalidate", true,
                            "resource_type", "image"
                    )
            );
            Object url = result.get("secure_url");
            if (url == null || String.valueOf(url).isBlank()) {
                throw ApiException.badRequest("Cloudinary did not return an image URL");
            }
            return String.valueOf(url);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            // The provider's message can contain account or request details (SEC-11): log it here
            // and give the client a fixed message.
            log.warn("event=avatar.upload.failed userId={} type={} detail={}",
                    userId, ex.getClass().getSimpleName(), safeMessage(ex));
            throw ApiException.badRequest("Could not upload image. Please try another photo.");
        }
    }

    private void requireConfigured() {
        if (!configured) {
            throw ApiException.badRequest("Cloudinary is not configured on the server");
        }
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }

    private static String safeMessage(Exception ex) {
        String msg = ex.getMessage();
        return msg == null || msg.isBlank() ? ex.getClass().getSimpleName() : msg;
    }
}
