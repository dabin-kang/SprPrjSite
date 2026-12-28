package com.sprevn.security;

import com.sprevn.entity.User;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

@Getter
public class CustomUserDetails implements UserDetails {

    private final User user;
    private final String role;

    public CustomUserDetails(User user) {
        this.user = user;
        if ("admin".equalsIgnoreCase(user.getId())) {
            this.role = "ROLE_ADMIN";
        } else if ("EDITOR".equalsIgnoreCase(user.getRole())) {
            this.role = "ROLE_EDITOR";
        } else {
            // Existing accounts with a null role remain regular members.
            this.role = "ROLE_MEMBER";
        }
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority(role));
    }

    @Override
    public String getPassword() { return user.getPassword(); }

    @Override
    public String getUsername() { return user.getId(); }

    @Override
    public boolean isAccountNonExpired() { return true; }

    @Override
    public boolean isAccountNonLocked() { return user.getStatus() != 2; }

    @Override
    public boolean isCredentialsNonExpired() { return true; }

    @Override
    public boolean isEnabled() { return user.getStatus() == 1; }
}
