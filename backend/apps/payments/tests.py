"""Phase E security regression tests for individual manual payment uploads."""

from __future__ import annotations

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APITestCase

from apps.lms.models import Course as LMSCourse

User = get_user_model()


class IndividualPaymentUploadSecurityTests(APITestCase):
    def setUp(self) -> None:
        self.pw = "StrongPass@123!"
        self.learner = User.objects.create_user(
            email="ind-pay-learner@test.local",
            password=self.pw,
            full_name="Ind Learner",
        )
        self.other_learner = User.objects.create_user(
            email="ind-pay-other@test.local",
            password=self.pw,
            full_name="Other Learner",
        )
        self.course = LMSCourse.objects.create(
            title="Paid Python Course",
            description="Individual marketplace paid course",
            category="Development",
            price=Decimal("499.00"),
            currency="INR",
            status=LMSCourse.Status.PUBLISHED,
        )
        self.url = "/api/v1/payments/submit/"
        self.client.force_authenticate(self.learner)

    def _submit(self, utr: str, filename: str, content: bytes, content_type: str = "image/png"):
        return self.client.post(
            self.url,
            {
                "course_id": str(self.course.id),
                "course_type": "lms",
                "payment_method": "upi",
                "utr_number": utr,
                "proof_image": SimpleUploadedFile(filename, content, content_type=content_type),
            },
            format="multipart",
        )

    def test_rejects_empty_spoofed_pdf_and_oversized_proofs(self) -> None:
        # Empty (0-byte) file rejected
        empty_res = self._submit("IND-UTR-EMPTY", "empty.png", b"", "image/png")
        self.assertEqual(empty_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("empty", str(empty_res.data).lower())

        # Spoofed content claiming image/png rejected
        spoof_png = self._submit("IND-UTR-SPOOF1", "fake.png", b"not-a-png-header", "image/png")
        self.assertEqual(spoof_png.status_code, status.HTTP_400_BAD_REQUEST)

        # Extension/signature mismatch (JPEG bytes named .png) rejected
        mismatch = self._submit("IND-UTR-MISMATCH", "wrong.png", b"\xff\xd8\xff\xe0jpeg", "image/png")
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)

        # PDF remains disallowed for individual course screenshots (do not apply org PDF rule)
        pdf_res = self._submit("IND-UTR-PDF", "doc.pdf", b"%PDF-1.4\nbody", "application/pdf")
        self.assertEqual(pdf_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Oversized (> 5 MB) valid PNG rejected
        big_png = b"\x89PNG\r\n\x1a\n" + (b"0" * (5 * 1024 * 1024 + 10))
        big_res = self._submit("IND-UTR-BIG", "big.png", big_png, "image/png")
        self.assertEqual(big_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_accepts_valid_image_signature_and_blocks_duplicate_utr(self) -> None:
        # Even if browser sends bogus MIME type, valid PNG magic bytes succeed
        ok_res = self._submit("IND-UTR-VALID-1", "proof.png", b"\x89PNG\r\n\x1a\nvalid", "application/octet-stream")
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED, ok_res.data)

        # Case-insensitive duplicate UTR rejected for another learner
        self.client.force_authenticate(self.other_learner)
        dup_res = self._submit("ind-utr-valid-1", "proof2.jpg", b"\xff\xd8\xff\xe0validjpeg", "image/jpeg")
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("utr_number", dup_res.data)

        # Valid JPEG accepted for other learner with unique UTR
        ok_jpg = self._submit("IND-UTR-VALID-2", "proof2.jpg", b"\xff\xd8\xff\xe0validjpeg", "image/jpeg")
        self.assertEqual(ok_jpg.status_code, status.HTTP_201_CREATED, ok_jpg.data)
