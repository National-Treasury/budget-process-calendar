from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import FinancialYearViewSet, HolidayViewSet, ProcessOwnerViewSet, ProcessTypeViewSet
from .views_actions import (
    lock_financial_year, unlock_financial_year,
    archive_financial_year, unarchive_financial_year
)


router = DefaultRouter(trailing_slash=False)
router.register("financial-years", FinancialYearViewSet, basename="financial-year")
router.register("process-types", ProcessTypeViewSet, basename="process-type")
router.register("process-owners", ProcessOwnerViewSet, basename="process-owner")
router.register("holidays", HolidayViewSet, basename="holiday")

urlpatterns = [
    path("financial-years/<int:pk>/lock", lock_financial_year, name="financial-year-lock"),
    path("financial-years/<int:pk>/unlock", unlock_financial_year, name="financial-year-unlock"),
    path("financial-years/<int:pk>/archive", archive_financial_year, name="financial-year-archive"),
    path("financial-years/<int:pk>/unarchive", unarchive_financial_year, name="financial-year-unarchive"),
] + router.urls
