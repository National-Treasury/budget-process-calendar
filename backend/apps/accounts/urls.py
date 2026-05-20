from django.urls import path

from .views import ChangePasswordView, ContactUserListView, ForgotPasswordView, LoginView, MeView, RefreshView, UserDetailView, UserListView


urlpatterns = [
    path("login", LoginView.as_view(), name="login"),
    path("refresh", RefreshView.as_view(), name="refresh"),
    path("forgot-password", ForgotPasswordView.as_view(), name="forgot-password"),
    path("change-password", ChangePasswordView.as_view(), name="change-password"),
    path("me", MeView.as_view(), name="me"),
    path("contact-users", ContactUserListView.as_view(), name="contact-users"),
    path("users", UserListView.as_view(), name="users"),
    path("users/<int:pk>", UserDetailView.as_view(), name="user-detail"),
]
