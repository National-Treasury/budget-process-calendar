from django.urls import path

from .views import (
    ChangePasswordView,
    ContactUserListView,
    ForgotPasswordView,
    LoginView,
    MeView,
    RefreshView,
    RegisterView,
    ResendVerificationCodeView,
    TechnicalContactUserListView,
    UserDetailView,
    UserListView,
    VerifyEmailCodeView,
)


urlpatterns = [
    path("login", LoginView.as_view(), name="login"),
    path("register", RegisterView.as_view(), name="register"),
    path("verify-email-code", VerifyEmailCodeView.as_view(), name="verify-email-code"),
    path("resend-verification-code", ResendVerificationCodeView.as_view(), name="resend-verification-code"),
    path("refresh", RefreshView.as_view(), name="refresh"),
    path("forgot-password", ForgotPasswordView.as_view(), name="forgot-password"),
    path("change-password", ChangePasswordView.as_view(), name="change-password"),
    path("me", MeView.as_view(), name="me"),
    path("contact-users", ContactUserListView.as_view(), name="contact-users"),
    path("technical-contact-users", TechnicalContactUserListView.as_view(), name="technical-contact-users"),
    path("users", UserListView.as_view(), name="users"),
    path("users/<int:pk>", UserDetailView.as_view(), name="user-detail"),
]
